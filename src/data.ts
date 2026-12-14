import { z } from 'zod'
import { moveName, ids, upper, lower, week, type Routine, type Move } from './plan.ts'
import { useState } from 'react'
const count = (max: number, min = 0) => z.number().int().min(min).max(max)
const name = z.string().trim().min(1).max(48)
const key = z.string().regex(/^[a-z0-9-]{1,64}$/)
const movement = z
  .object({
    id: z.enum([...ids, 'custom'] as const),
    name: name.optional(),
    cue: z.string().max(240).optional(),
    work: count(600, 1),
    rest: count(600),
    reps: count(200),
    hold: count(120),
    perSide: z.boolean(),
  })
  .refine((m) => (m.id !== 'custom' || !!m.name) && m.reps * m.hold * (m.perSide ? 2 : 1) <= m.work)
const routine = z.object({
  id: key,
  name,
  art: z.enum(['push', 'squat', 'bird']),
  rounds: count(12, 1),
  warm: z.array(movement).max(50),
  main: z.array(movement).min(1).max(50),
  cool: z.array(movement).max(50),
})
const log = z.object({
  id: key,
  plan: key,
  name,
  at: z.number().int().min(0).max(8640000000000000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  elapsed: count(9999999),
  finished: z.boolean(),
  completed: count(700),
  steps: count(700),
  records: z
    .array(z.object({ name, amount: count(600), unit: z.enum(['reps', 'per side', 'sec']) }))
    .max(700),
})
export type Entry = z.infer<typeof log>
export type AudioMode = 'voice' | 'chimes' | 'silent'
const schema = z
  .object({
    version: z.literal(1),
    routines: z.array(routine),
    schedule: z.array(key.nullable()).length(7),
    logs: z.array(log),
    mode: z.enum(['voice', 'chimes', 'silent']),
    show: z.boolean(),
    vibrate: z.boolean(),
    prepare: z.boolean(),
  })
  .refine(
    (d) =>
      new Set(d.routines.map((r) => r.id)).size === d.routines.length &&
      d.schedule.every((id) => id === null || d.routines.some((r) => r.id === id)),
  )
export type Data = z.infer<typeof schema>
export function parseBackup(text: string): Data {
  return schema.parse(JSON.parse(text))
}
export function saveRoutine(data: Data, r: Routine, days: number[]) {
  const item = routine.parse(r)
  return {
    ...data,
    routines: data.routines.some((t) => t.id === item.id)
      ? data.routines.map((t) => (t.id === item.id ? item : t))
      : [...data.routines, item],
    schedule: data.schedule.map((id, i) => (days.includes(i) ? item.id : id === item.id ? null : id)),
  }
}
export function original(p: Routine): Routine {
  const { id, name, art, rounds, warm, main, cool } = p
  return { id, name, art, rounds, warm, main, cool }
}
export function dateKey(d: Date) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
}
export function historyRecord(m: Move) {
  return {
    name: moveName(m),
    amount: m.reps || m.work,
    unit: (!m.reps ? 'sec' : m.perSide ? 'per side' : 'reps') as Entry['records'][number]['unit'],
  }
}
const storageKey = 'form.v1'
function initial(): { data: Data; warning: string } {
  const data: Data = {
    version: 1,
    routines: [original(upper), original(lower)],
    schedule: week.map((p) => p?.id ?? null),
    logs: [],
    mode: 'voice',
    show: true,
    vibrate: false,
    prepare: true,
  }
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return { data: parseBackup(saved), warning: '' }
    data.mode = localStorage.getItem('sound') === 'false' ? 'silent' : 'voice'
    data.show = localStorage.getItem('showDemo') !== 'false'
    localStorage.setItem(storageKey, JSON.stringify(data))
    return { data, warning: '' }
  } catch {
    return { data, warning: 'Could not open saved data. Use Export before leaving.' }
  }
}
export type Update = (d: Partial<Data>) => void
export function useData() {
  const [{ data, warning }, set] = useState(initial)
  function update(patch: Partial<Data>) {
    const next = { ...data, ...patch }
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      set({ data: next, warning: '' })
    } catch {
      set({ data: next, warning: 'Changes are in memory only. Export a backup before leaving.' })
    }
  }
  return { data, warning, update }
}
