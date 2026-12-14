import { type Step } from './plan.ts'
export type Clock = {
  index: number
  elapsed: number
  since: number | null
  done: boolean
  trained?: number
  completed?: number[]
  confirmed?: number[]
}
export function tick(steps: Step[], clock: Clock, now: number): Clock {
  if (clock.since === null || !steps[clock.index]) return clock
  let { index, elapsed, done, completed = [], trained = 0 } = clock
  const before = Math.max(0, elapsed)
  elapsed += Math.max(0, now - clock.since)
  trained += Math.max(0, elapsed) - before
  while (index < steps.length) {
    const step = steps[index]
    if ((done || elapsed >= step.work * 1000) && !completed.includes(index))
      completed = [...completed, index]
    if (elapsed < step.seconds * 1000) break
    elapsed -= step.seconds * 1000
    index++
    done = false
  }
  if (index === steps.length) {
    trained -= elapsed
    elapsed = 0
  }
  return {
    ...clock,
    index,
    elapsed,
    completed,
    trained,
    done,
    since: index === steps.length ? null : now,
  }
}
export function resting(s: Step, c: Clock) {
  return c.done || c.elapsed >= s.work * 1000
}
export function markDone(c: Clock): Clock {
  const add = (items: number[] = []) => (items.includes(c.index) ? items : [...items, c.index])
  return { ...c, done: true, completed: add(c.completed), confirmed: add(c.confirmed) }
}
export function jump(c: Clock, delta: 1 | -1, now: number): Clock {
  return {
    ...c,
    index: Math.max(0, c.index + delta),
    elapsed: 0,
    done: false,
    since: c.since === null ? null : now,
  }
}
