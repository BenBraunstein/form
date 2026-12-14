import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--no-sandbox'] })
try {
  const context = await b.newContext({
    viewport: { width: 390, height: 820 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  const p = await context.newPage(),
    errors = []
  p.on('pageerror', (e) => {
    console.log(e)
    errors.push(e)
  })
  p.setDefaultTimeout(14000)
  const url = process.env.FORM_URL || 'http://localhost:5173'
  await p.addInitScript(() => {
    window.heard = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: { getVoices: () => [], speak: (u) => window.heard.push(u.text), cancel() {} },
    })
  })
  await p.goto(url)
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const see = (t) => p.getByText(t, { exact: true }).first().waitFor()
  const shot = (name) =>
    process.env.SHOTS ? p.screenshot({ path: '/tmp/form-' + name + '.png' }) : null
  if (!url.startsWith('file:')) {
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null)
    await context.setOffline(true)
    await p.reload()
    console.log('Reloaded fully offline')
  }
  await click('Routines')
  await shot('routines')
  await p.locator('.card').first().click()
  await click('Duplicate')
  await shot('editor')
  await click('Increase Rounds')
  await click('Move Push-up down')
  assert.match(await p.locator('section').nth(1).locator('.sortRow').first().innerText(), /Face-down/)
  await p
    .locator('section')
    .nth(1)
    .locator('.sortRow')
    .nth(1)
    .getByText('Push-up', { exact: false })
    .first()
    .click()
  await shot('reps')
  await click('Increase Reps')
  await click('Done')
  await click('Add cooldown')
  await click('March in place')
  await click('Done')
  await click('Save')
  await see('3 rounds')
  await click('Back')
  await click('New routine')
  await p.getByLabel('Routine name').fill('Morning reset')
  await click('Sun')
  await click('Add exercise')
  await shot('picker')
  await click('Custom exercise')
  await p.getByLabel('Exercise name', { exact: true }).fill('Easy stretch')
  await p.getByLabel('Coaching cue').fill('Keep shoulders relaxed.')
  await p.getByLabel('Work (s)', { exact: true }).fill('3')
  await p.getByLabel('Rest (s)', { exact: true }).fill('1')
  await click('Done')
  await click('Save')
  await p.reload()
  await see('Morning reset')
  await click('Start workout')
  await see('Get ready')
  await see('Keep shoulders relaxed.')
  await see('Workout complete')
  console.log(await p.evaluate(() => window.heard))
  assert.ok(await p.evaluate(() => window.heard.some((x) => x.includes('Easy stretch'))))
  await click('Back to Today')
  await click('History')
  await see('Sessions')
  await shot('history')
  await p.getByRole('button', { name: /Morning reset/ }).click()
  await see('3 sec')
  await click('Close')
  await click('Settings')
  await shot('settings')
  const [download] = await Promise.all([p.waitForEvent('download'), click('Export')])
  await p.locator('input[type=file]').setInputFiles(await download.path())
  await click('Restore backup')
  await click('Exercises')
  for (const id of [
    'bird',
    'push',
    'squat',
    'bridge',
    'wall',
    'rolls',
    'march',
    'calf',
    'counter',
    'pull',
    'plank',
  ]) {
    await p.evaluate((id) => (location.hash = 'Exercises//' + id), id)
    await p.waitForSelector('canvas')
    await p.waitForFunction(() => document.querySelector('.cue')?.textContent)
    assert.ok(await p.locator('canvas').isVisible())
    await click('Show muscle areas')
    await click('Hide muscle areas')
    await click('Got it')
  }
  assert.deepEqual(errors, [])
  console.log('Editing, navigation, voice, log, backup and 11 demo checks passed')
} finally {
  await b.close()
}
