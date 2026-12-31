import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = process.env.GAME_URL || new URL('../docs/index.html', import.meta.url).href
async function start(t) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  t.after(() => assert.deepEqual(errors, []))
  page.setDefaultTimeout(6000)
  await page.goto(url)
  const tap = (selector) => page.locator(selector).tap()
  const read = (selector) => page.locator(selector).textContent()
  const values = () => page.locator('#readouts strong').allTextContents()
  const steps = async (indexes) => {
    for (const i of indexes) await page.locator('.cell').nth(i).tap()
  }
  return { page, tap, read, values, steps }
}
test('guest links respect campaign progress and all controls fit after rotating', async (t) => {
  const { page, read, tap } = await start(t)
  await page.evaluate(() => (location.hash = 'level=28'))
  await page.getByText('Guest challenge · Level 28').waitFor()
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [667, 375],
    [844, 390],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
    const clipped = await page.evaluate(() => {
      const fits = (el) => {
        const r = el.getBoundingClientRect()
        return (
          r.left >= -1 &&
          r.top >= -1 &&
          r.right <= innerWidth + 1 &&
          r.bottom <= innerHeight + 1 &&
          r.height > 0
        )
      }
      return [...document.querySelectorAll('#stage,#message,#actions button,nav button')]
        .filter((el) => !fits(el))
        .map((el) => el.id)
    })
    assert.deepEqual(clipped, [], width + ' by ' + height)
  }
  await tap('#map')
  assert.equal(await page.locator('.levels button:enabled').count(), 1)
  await tap('.levels button:enabled')
  assert.match(await read('#chapter'), /^Level 1 /)
})
test('a save from the previous release keeps its stars, skin and current level', async (t) => {
  const { page, read, tap } = await start(t)
  await page.evaluate(
    (slug) =>
      localStorage.setItem(
        slug + '-v1',
        JSON.stringify({
          stars: [3],
          best: [8],
          skin: 1,
          last: 1,
          still: true,
          saved: { level: 1, moves: [999, 12] },
        }),
      ),
    'echo-heist',
  )
  await page.reload()
  assert.match(await read('#chapter'), /^Level 2 /)
  await tap('#skins')
  assert.match(await read('#content'), /3 of 90/)
  assert.match(await page.locator('.locker button').nth(1).textContent(), /Equipped/)
})
test('one swipe on the starting tile advances one step', async (t) => {
  const { page, values } = await start(t)
  const r = await page.locator('.cell').nth(9).boundingBox()
  const session = await page.context().newCDPSession(page)
  const send = (type, dy) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: r.x + r.width / 2, y: r.y + r.height / 2 + dy }],
    })
  await send('touchStart', 0)
  await send('touchMove', -50)
  await send('touchEnd', 0)
  assert.deepEqual(await values(), ['1', '1', '0'])
})
test('resume both rooms, back up a single beat and retry the vault without recording again', async (t) => {
  const { page, steps, values, tap, read } = await start(t)
  await steps([6, 3, 4, 1, 2, 20, 19])
  await page.reload()
  assert.deepEqual(await values(), ['2', '2', '0'])
  await steps([16, 15, 12])
  assert.equal(await read('.rating'), '★★☆')
  await page.keyboard.press('z')
  assert.deepEqual(await values(), ['2', '4', '1'])
  await steps([12])
  await page.getByRole('button', { name: 'Retry vault', exact: true }).tap()
  assert.deepEqual(await values(), ['2', '0', '0'])
  await steps([22, 19, 16, 15, 12])
  assert.equal(await read('.rating'), '★★★')
  assert.equal(await page.locator('.record').textContent(), 'New personal best')
  await tap('.unlock')
  await tap('#close')
  await tap('#endbar .primary')
  assert.match(await read('#chapter'), /^Level 2 /)
})
test('a clean heist earns a medal and Enter advances past the result', async (t) => {
  const { page, steps, tap, read } = await start(t)
  await steps([6, 3, 4, 1, 2, 22, 19, 16, 15, 12])
  assert.match(await read('.record'), /Ghost job/)
  await tap('.unlock')
  await page.keyboard.press('Enter')
  assert.match(await read('#chapter'), /^Level 2 /)
  await tap('#map')
  assert.equal(await page.locator('.mastered').count(), 1)
})
