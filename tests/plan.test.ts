import { test } from 'node:test'
import assert from 'node:assert/strict'
import { upper, lower, week, total, clock } from '../src/plan.ts'
import { tick, jump, resting } from '../src/timer.ts'
const initial = { index: 0, elapsed: 0, since: 0, done: false }
test('Schedule and revised card totals', () => {
  assert.deepEqual(week, [upper, lower, null, upper, lower, null, null])
  assert.equal(clock(total(upper)), '10:00')
  assert.equal(clock(total(lower)), '12:00')
  for (const { steps } of [lower, upper]) {
    assert.deepEqual(
      steps.slice(0, 3).map((s) => s.seconds),
      [60, 30, 30],
    )
    const round = (n: number) =>
      steps.filter((s) => s.round === n).map((s) => [s.id, s.target, s.seconds])
    assert.deepEqual(round(1), round(2))
  }
})
test('Long gap catches up at the correct phase, including the final interval', () => {
  assert.equal(tick(upper.steps, initial, 119999).index, 2)
  assert.equal(tick(upper.steps, initial, 120000).index, 3)
  assert.equal(tick(lower.steps, initial, 719999).index, 12)
  assert.equal(tick(lower.steps, initial, 720000).since, null)
})
test('Done leaves fixed interval intact and finishing a set clears rest', () => {
  const s = upper.steps
  const now = tick(s, initial, 128000)
  assert.equal(resting(s[now.index], now), false)
  assert.equal(resting(s[now.index], { ...now, done: true }), true)
  assert.equal(resting(s[now.index], tick(s, now, 160000)), true)
  assert.deepEqual(tick(s, { ...now, done: true }, 180000), {
    trained: 180000,
    completed: [0, 1, 2, 3],
    index: 4,
    elapsed: 0,
    done: false,
    since: 180000,
  })
})
test('Plank hold rests after 10 seconds. Pausing preserves time and skip clears rest.', () => {
  const s = lower.steps,
    hold = tick(s, initial, 310000)
  assert.equal(s[hold.index].id, 'plank')
  assert.equal(resting(s[hold.index], hold), true)
  const paused = { ...hold, since: null }
  assert.deepEqual(tick(s, paused, 500000), paused)
  assert.deepEqual(jump(paused, -1, 700000), {
    ...paused,
    index: 5,
    since: null,
    elapsed: 0,
    done: false,
  })
})
import { compile, uid, move } from '../src/plan.ts'
import { markDone } from '../src/timer.ts'
import { original, saveRoutine, parseBackup, type Data } from '../src/data.ts'
const data: Data = {
  version: 1,
  routines: [original(upper), original(lower)],
  schedule: week.map((p) => p?.id ?? null),
  logs: [],
  mode: 'chimes',
  show: true,
  vibrate: false,
  prepare: false,
}
test('Custom schedules replace only assigned days and backup round trips', () => {
  const copy = { ...original(upper), id: uid(), rounds: 3, cool: [move('rolls', 0, 10, 0)] }
  const updated = saveRoutine(data, copy, [0, 6])
  assert.deepEqual(updated.schedule, [copy.id, 'lower', null, 'upper', 'lower', null, copy.id])
  const stored = parseBackup(JSON.stringify(updated))
  assert.deepEqual(stored, updated)
  const built = compile(stored.routines[2])
  assert.equal(total(built), 850)
  assert.equal(built.steps.at(-1)?.round, -1)
  assert.equal(built.steps.filter((s) => s.round === 0).length, 3)
  assert.throws(() => parseBackup(JSON.stringify({ ...updated, schedule: ['missing'] })))
  assert.throws(() => saveRoutine(updated, { ...copy, main: [move('push', 5, 0)] }, []))
})
test('Preparation does not count. Completed reps count once even after going back.', () => {
  const steps = upper.steps
  const ready = tick(steps, { ...initial, elapsed: -3000 }, 3000)
  assert.equal(ready.trained, 0)
  const set = markDone(tick(steps, ready, 124000))
  const skip = jump(jump(set, 1, 124000), -1, 124000)
  const again = tick(steps, skip, 184000)
  assert.deepEqual(again.confirmed, [3])
  assert.deepEqual(again.completed, [0, 1, 2, 3])
  assert.equal(again.trained, 181000)
})
test('Skipping never earns completion. Background delays cannot exceed planned time.', () => {
  const skip = jump(initial, 1, 5)
  const end = tick(lower.steps, skip, 900000)
  assert.equal(end.trained, 660000)
  assert.equal(end.completed?.length, lower.steps.length - 1)
  assert.ok(!end.completed?.includes(0))
})
