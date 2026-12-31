import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
test('earn all 90 stars through the live board, then reload the unlocked wardrobe', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))

  await page.goto(new URL('../docs/index.html', import.meta.url).href)
  const result = await page.evaluate(() => {
    const root = (s) => document.querySelector(s)
    let steps = 0
    for (let i = 0; i < 30; i++) {
      if (!root('#chapter').textContent.startsWith('Level ' + (i + 1) + ' /'))
        throw Error('Missing mission ' + i)
      if (document.documentElement.scrollWidth > innerWidth) throw Error('Mobile overflow at ' + i)
      for (let j = 0; j < 25 && !root('dialog').open; j++) {
        root('#hint').click()
        const cell = root('.cell.hint')
        if (!cell || cell.disabled)
          throw Error('Bad hint on mission ' + i + ', move ' + j + ' ' + root('#message').textContent)
        cell.click()
        steps++
      }
      if (root('.rating')?.textContent !== '★★★')
        throw Error('Mission ' + i + ' failed: ' + root('#message').textContent)
      if (i < 29) root('#content .primary').click()
    }
    return steps
  })
  assert.ok(result >= 30)
  await page.reload()
  await page.locator('#skins').click()
  assert.equal(await page.locator('.locker button:enabled').count(), 8)
  assert.match(await page.locator('#content').textContent(), /90 of 90/)
  assert.deepEqual(errors, [])
})
