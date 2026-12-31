import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { openGame } from './game.mjs'

async function tabs(t, engine) {
  const browser = await engine.launch()
  t.after(() => browser.close())
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  context.setDefaultTimeout(7500)
  const older = await context.newPage()
  // Storage notifications can be delayed in a background tab.
  await older.addInitScript(() => addEventListener('storage', (e) => e.stopImmediatePropagation()))
  await openGame(t, older)
  const player = await context.newPage()
  await openGame(t, player)
  return { older, player }
}

async function win(page) {
  await page.evaluate(() => {
    const cells = document.querySelectorAll('.cell')
    for (const i of [6, 3, 4, 1, 2, 22, 19, 16, 15, 12]) cells[i].click()
  })
  assert.equal(await page.locator('.rating').textContent(), '★★★')
  assert.match(await page.locator('.record').textContent(), /Ghost job/)
}

for (const engine of [chromium, firefox, webkit]) {
  test(engine.name() + ' keeps the win when an older tab changes sound', async (t) => {
    const { older, player } = await tabs(t, engine)
    await win(player)
    await player.click('.unlock')
    await player.click('#content .primary')
    await player.click('#help')
    await player.locator('#content input').first().check()
    await older.click('#sound')
    await player.reload()
    assert.match(await player.textContent('#chapter'), /^Level 2 /)
    assert.equal(await player.getAttribute('#sound', 'aria-pressed'), 'true')
    await player.click('#map')
    assert.equal(await player.locator('.mastered').count(), 1)
    assert.match(await player.textContent('#content'), /3 \/ 90 stars/)
    await player.click('#close')
    await player.click('#skins')
    assert.match(await player.locator('.locker button').nth(1).textContent(), /Equipped/)
    await player.click('#close')
    await player.click('#help')
    assert.equal(await player.locator('#content input:not(:checked)').count(), 0)
    await older.reload()
    assert.match(await older.textContent('#chapter'), /^Level 2 /)
    assert.ok(await older.evaluate(() => data.best[0] > 0 && data.saved === null))
  })
}

test('changing sound preserves a checkpoint, and a reset clears it even in a stale tab', async (t) => {
  const { older, player } = await tabs(t, chromium)
  await player.locator('.cell').nth(6).click()
  await older.click('#sound')
  await older.reload()
  assert.match(await older.textContent('#message'), /Resumed/)
  await player.click('#restart')
  await older.click('#sound')
  await player.reload()
  assert.equal(await player.evaluate(() => data.saved), null)
  assert.doesNotMatch(await player.textContent('#message'), /Resumed/)
  assert.equal(await player.getAttribute('#sound', 'aria-pressed'), 'false')
})

test('storage denial still allows play, settings and a win in memory', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied', 'SecurityError')
      },
    })
  })
  await openGame(t, page)
  await page.click('#sound')
  await win(page)
  await page.click('#content .primary')
  await page.click('#help')
  assert.match(await page.textContent('#content'), /session is temporary/)
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'true')
  assert.match(await page.textContent('#chapter'), /^Level 2 /)
})

test('finishing an old level cannot erase a newer level in progress', async (t) => {
  const { player, older } = await tabs(t, chromium)
  await win(player)
  await player.click('#content .primary')
  await player.click('#hint')
  await player.click('.cell.hint')
  const checkpoint = await player.evaluate(() => data.saved)
  assert.equal(checkpoint.level, 1)
  await win(older)
  await player.reload()
  assert.match(await player.textContent('#chapter'), /^Level 2 /)
  assert.deepEqual(await player.evaluate(() => data.saved), checkpoint)
  assert.match(await player.textContent('#message'), /Resumed/)
})

test('a reload during competing writes recovers the win and both settings', async (t) => {
  const { player, older } = await tabs(t, chromium)
  // Hold the real origin lock until after the winning page has gone away.
  await older.evaluate(() => {
    const entered = Promise.withResolvers()
    const hold = Promise.withResolvers()
    window.releaseSave = hold.resolve
    navigator.locks
      .request(storageKey, () => {
        entered.resolve()
        return hold.promise
      })
      .catch(entered.reject)
    return entered.promise
  })
  await Promise.all([
    win(player),
    older.evaluate(() => {
      document.querySelector('#sound').click()
      document.querySelector('#help').click()
      document.querySelector('#content input').click()
    }),
  ])
  await player.reload()
  assert.match(await player.textContent('#chapter'), /^Level 2 /)
  assert.ok(await player.evaluate(() => data.volume && data.still && data.medals[0]))
  await older.evaluate(async () => {
    window.releaseSave()
    await navigator.locks.request(storageKey, () => {})
  })
  await older.reload()
  const saved = await older.evaluate(() => JSON.parse(localStorage.getItem(storageKey)))
  assert.equal(saved.last, 1)
  assert.equal(saved.stars[0], 3)
  assert.ok(saved.best[0] > 0 && saved.medals[0])
  assert.equal(saved.saved, null)
  assert.ok(saved.volume && saved.still)
})

test('a daily win and the campaign checkpoint survive a sound change in another tab', async (t) => {
  const { player, older } = await tabs(t, chromium)
  await player.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'))
  await player.click('#hint')
  await player.click('.cell.hint')
  const checkpoint = await player.evaluate(() => data.saved)
  assert.ok(checkpoint.moves.length)
  await player.click('#daily')
  await player.click('#content .primary')
  await player.evaluate(() => {
    for (let i = 0; i < 25 && !document.querySelector('dialog').open; i++) {
      document.querySelector('#hint').click()
      document.querySelector('.cell.hint').click()
    }
  })
  await older.click('#sound')
  await player.reload()
  const progress = await player.evaluate(() => data)
  assert.equal(progress.day, '2026-12-30')
  assert.ok(progress.daily > 0 && progress.volume)
  assert.deepEqual(progress.saved, checkpoint)
  assert.equal(progress.stars[0], 0)
})

test('the highest result survives a lower score and the daily resets on a new UTC day', async (t) => {
  const { older, player } = await tabs(t, chromium)
  await Promise.all(
    [older, player].map((page, i) =>
      page.evaluate(
        (score) => {
          persist({ day: '2026-01-01', daily: 99 })
          persist({ day: '2026-01-02', daily: score })
          persist({ record: 50 - score })
          persist({ level: 0, stars: score === 20 ? 3 : 1, best: score, medal: score === 20 })
        },
        (i + 1) * 10,
      ),
    ),
  )
  await older.evaluate(() => persist({ day: '2026-01-01', daily: 120 }))
  await player.reload()
  assert.deepEqual(
    await player.evaluate(() => [
      data.day,
      data.daily,
      data.record,
      data.stars[0],
      data.best[0],
      data.medals[0],
    ]),
    ['2026-01-02', 20, 40, 3, 20, true],
  )
})

test('a full store leaves existing progress readable and new preferences usable in memory', async (t) => {
  const { player } = await tabs(t, chromium)
  await win(player)
  await player.reload()
  await player.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await player.click('#sound')
  await player.click('#help')
  assert.match(await player.textContent('#content'), /session is temporary/)
  assert.equal(await player.getAttribute('#sound', 'aria-pressed'), 'true')
  await player.reload()
  assert.match(await player.textContent('#chapter'), /^Level 2 /)
  assert.equal(await player.getAttribute('#sound', 'aria-pressed'), 'false')
})

test('without Web Locks a tab can still save progress and change preferences', async (t) => {
  const { older, player } = await tabs(t, chromium)
  await player.context().addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
  await Promise.all([player.reload(), older.reload()])
  await win(player)
  await player.click('#content .primary')
  await player.click('#hint')
  await player.click('.cell.hint')
  await older.click('#sound')
  await win(older)
  await player.reload()
  assert.match(await player.textContent('#chapter'), /^Level 2 /)
  assert.ok(await player.evaluate(() => data.volume && data.medals[0] && data.saved?.level === 1))
  assert.match(await player.textContent('#message'), /Resumed/)
})
