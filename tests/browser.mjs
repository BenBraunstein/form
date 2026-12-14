import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--no-sandbox'] })
try {
  const page = await browser.newPage({
    viewport: { width: 412, height: 877 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.flags = { acquired: 0, released: 0 }
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          window.flags.acquired++
          return {
            release: async () => {
              window.flags.released++
            },
            addEventListener() {},
          }
        },
      },
    })
  })
  await page.goto(process.env.FORM_URL || 'http://localhost:5173')
  const click = async (name) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: '/tmp/' + name + '.png' })
  }
  const see = async (text) => page.getByText(text, { exact: true }).first().waitFor()
  await page.locator('.days button').first().click()
  await click('Preview')
  await see('6 × 3 sec holds  ·  60 sec interval')
  await shot('preview')
  await click('Start workout')
  await see('March in place')
  await shot('player')
  await click('Pause')
  await see('Paused')
  assert.deepEqual(await page.evaluate(() => window.flags), { acquired: 1, released: 1 })
  await click('Resume')
  await click('Next step')
  await click('Next step')
  await page.waitForSelector('canvas')
  await page.waitForTimeout(450)
  await shot('playersquat')
  await click('Next step')
  await see('Push-up')
  await click('Finished reps')
  await see('Take a breather')
  await shot('rest')
  await click('Previous step')
  await click('Hide demos')
  await click('Next step')
  assert.equal(await page.locator('canvas').count(), 0)
  await click('Stop workout')
  await click('Keep going')
  await click('Stop workout')
  await click('Stop')
  await page.locator('.days button').nth(1).click()
  await see('Core & Legs')
  await shot('tuesday')
  await click('Start workout')
  for (let i = 0; i < 13; i++) await click('Next step')
  await see('Session ended')
  await click('Back to Today')
  await click('Exercises')
  await page.locator('.demoCard').nth(2).click()
  await page.waitForSelector('canvas')
  await click('0.5×')
  await click('Pause demo')
  await click('Reset camera')
  await click('Play demo')
  await click('Got it')
  await page.getByRole('searchbox').fill('glute')
  await page.getByRole('button', { name: /Glute bridge/ }).waitFor()
  await click('Routines')
  await page.locator('.card').first().click()
  await page.locator('.item').first().click()
  await click('Got it')
  await click('Back')
  await page.locator('nav').getByText('Today').click()
  await click('Settings')
  await page.getByRole('switch').nth(1).click()
  await click('Close')
  for (const width of [320, 360, 412, 640, 760, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 })
    await page.waitForTimeout(130)
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'overflow ' + width)
  }
  assert.deepEqual(errors, [])
  console.log('All browser checks passed')
} finally {
  await browser.close()
}
