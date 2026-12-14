import { useState, useEffect } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  GripVertical,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  compile,
  moveName,
  duration,
  total,
  dow,
  preset,
  ids,
  exercises,
  move,
  target,
  uid,
  type Move,
  type Routine,
} from './plan'
import { covers } from './art'
import { Modal } from './Modal'
import type { Data } from './data'

const sections = { warm: 'Warm-up', main: 'Main set', cool: 'Cooldown' }
type Part = keyof typeof sections
export function blank(): Routine {
  return { id: uid(), name: '', art: 'push', rounds: 1, warm: [], main: [], cool: [] }
}
function Quantity({
  title,
  n,
  change,
  min = 0,
  max = 600,
  step = 1,
}: {
  title: string
  n: number
  change: (v: number) => void
  min?: number
  max?: number
  step?: number
}) {
  const [draft, set] = useState<string>()
  const update = (v: number) => change(Math.min(max, Math.max(min, Math.round(v))))
  return (
    <div className="line qty">
      <b>{title}</b>
      <div className="row">
        <button aria-label={'Decrease ' + title} disabled={n <= min} onClick={() => update(n - step)}>
          <Minus />
        </button>
        <input
          type="number"
          aria-label={title}
          min={min}
          max={max}
          inputMode="numeric"
          value={draft ?? n}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            set(e.target.value)
            update(Number(e.target.value))
          }}
          onBlur={() => set(undefined)}
        />
        <button aria-label={'Increase ' + title} disabled={n >= max} onClick={() => update(n + step)}>
          <Plus />
        </button>
      </div>
    </div>
  )
}
function SortRow({
  tag,
  m,
  edit,
  shift,
  first,
  last,
}: {
  tag: string
  m: Move
  edit: () => void
  shift: (by: number) => void
  first: boolean
  last: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tag,
  })
  const title = moveName(m)
  return (
    <div
      ref={setNodeRef}
      className="sortRow row"
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 3 : 0 }}
    >
      <button className="drag" {...attributes} {...listeners} aria-label={'Drag ' + title}>
        <GripVertical />
      </button>
      <button className="flex" onClick={edit}>
        <span className="flex">
          {title}
          <small>
            {m.reps ? target(m) + ' · ' : ''}
            {m.work}s work{m.rest ? ' + ' + m.rest + 's rest' : ''}
          </small>
        </span>
        <ChevronRight />
      </button>
      <button disabled={first} aria-label={'Move ' + title + ' up'} onClick={() => shift(-1)}>
        <ArrowUp />
      </button>
      <button disabled={last} aria-label={'Move ' + title + ' down'} onClick={() => shift(1)}>
        <ArrowDown />
      </button>
    </div>
  )
}
type Edit = { part: Part; index: number; m?: Move }
export function Editor({
  initial,
  data,
  save,
  cancel,
}: {
  initial: Routine
  data: Data
  save: (item: Routine, days: number[]) => void
  cancel: () => void
}) {
  const [r, set] = useState(initial)
  const [days, select] = useState(dow.flatMap((_, i) => (data.schedule[i] === r.id ? [i] : [])))
  const [edit, open] = useState<Edit>()
  const [discard, ask] = useState(false)
  const existing = data.routines.some((x) => x.id === r.id)
  const conflicts = days.filter((i) => data.schedule[i] && data.schedule[i] !== r.id)
  const seconds = total(compile(r))
  function patch(p: Partial<Routine>) {
    set({ ...r, ...p })
  }
  function commit(item?: Move) {
    if (!edit) return
    const a = r[edit.part].slice()
    a.splice(edit.index, 1, ...(item ? [item] : []))
    patch({ [edit.part]: a })
    open(undefined)
  }
  function back() {
    if (edit) open(undefined)
    else ask(true)
  }
  useEffect(() => {
    const leave = () => {
      history.pushState({ editor: true }, '', location.href)
      back()
    }
    window.addEventListener('popstate', leave)
    return () => window.removeEventListener('popstate', leave)
  })
  const m = edit?.m
  function update(diff: Partial<Move>) {
    if (edit && m) open({ ...edit, m: { ...m, ...diff } })
  }
  const tooShort = m && m.hold * m.reps * (m.perSide ? 2 : 1) > m.work
  const saved = [...data.routines, r]
    .flatMap((t) => [...t.warm, ...t.main, ...t.cool])
    .filter((m) => m.id === 'custom')
  const customs = [...new Map(saved.map((m) => [m.name, m])).values()]
  return (
    <main className="editor">
      <div className="line editHeader">
        <button className="circle" onClick={back} aria-label="Cancel editing">
          <X />
        </button>
        <b>{existing ? 'Edit routine' : 'New routine'}</b>
        <button
          className="primary"
          disabled={!r.name.trim() || !r.main.length}
          onClick={() => save({ ...r, name: r.name.trim() }, days)}
        >
          Save
        </button>
      </div>
      <label className="field">
        Routine name
        <input
          placeholder="e.g. Morning strength"
          maxLength={48}
          value={r.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <div className="line summary">
        <strong>{duration(seconds)}</strong>
        <span>{compile(r).steps.length} intervals</span>
      </div>
      {seconds > 900 && <p className="warning">This is over your 15-minute target.</p>}
      <div className="covers">
        {(['push', 'squat', 'bird'] as const).map((id) => (
          <button
            key={id}
            aria-pressed={r.art === id}
            aria-label={exercises[id].name + ' cover'}
            onClick={() => patch({ art: id })}
          >
            <img alt="" src={covers[id]} />
          </button>
        ))}
      </div>
      <h2 className="title">Weekly schedule</h2>
      <div className="assign">
        {dow.map((day, i) => (
          <button
            key={day}
            aria-pressed={days.includes(i)}
            onClick={() => select(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}
          >
            {day}
          </button>
        ))}
      </div>
      <small>
        {conflicts.length
          ? 'Saving replaces the scheduled routine on ' + conflicts.map((i) => dow[i]).join(', ') + '.'
          : 'Leave days unselected for an on-demand routine.'}
      </small>
      {(Object.keys(sections) as Part[]).map((part) => {
        const list = r[part],
          keys = list.map((_, i) => part + i)
        function shift(from: number, to: number) {
          patch({ [part]: arrayMove(list, from, to) })
        }
        return (
          <section key={part}>
            <h2 className="title">
              {sections[part]}{' '}
              <em>
                {part === 'main'
                  ? duration(list.reduce((t, m) => t + m.work + m.rest, 0)) + ' per round'
                  : 'Optional'}
              </em>
            </h2>
            {part === 'main' && (
              <Quantity
                title="Rounds"
                min={1}
                max={12}
                n={r.rounds}
                change={(rounds) => patch({ rounds })}
              />
            )}
            <DndContext
              collisionDetection={closestCenter}
              onDragEnd={({ active, over }) => {
                if (over) shift(keys.indexOf(String(active.id)), keys.indexOf(String(over.id)))
              }}
            >
              <SortableContext items={keys} strategy={verticalListSortingStrategy}>
                {list.map((m, index) => (
                  <SortRow
                    key={keys[index]}
                    tag={keys[index]}
                    m={m}
                    first={!index}
                    last={index === list.length - 1}
                    shift={(by) => shift(index, index + by)}
                    edit={() => open({ part, index, m })}
                  />
                ))}
              </SortableContext>
            </DndContext>
            <button
              disabled={list.length >= 50}
              className="addMove"
              onClick={() => open({ part, index: list.length })}
            >
              <Plus />
              Add {part === 'main' ? 'exercise' : sections[part].toLowerCase()}
            </button>
          </section>
        )
      })}
      {!r.main.length && <small>Add at least one exercise to the main set to save.</small>}
      {edit && !m && (
        <Modal close={() => open(undefined)} title="Choose exercise">
          <button
            className="item link"
            onClick={() => open({ ...edit, m: { ...move('custom', 0, 30, 0), name: '', cue: '' } })}
          >
            <Plus />
            Custom exercise
          </button>
          {[
            ...ids.map((id) => (edit.part === 'main' ? preset[id] : move(id, 0, 30, 0))),
            ...customs,
          ].map((opt, i) => (
            <button key={i} className="item" onClick={() => open({ ...edit, m: opt })}>
              {opt.id !== 'custom' && <img className="thumb" alt="" src={covers[opt.id]} />}
              <span className="flex">{moveName(opt)}</span>
              <Plus />
            </button>
          ))}
        </Modal>
      )}
      {edit && m && (
        <Modal
          key={edit.part + edit.index + m.id}
          title={m.id === 'custom' ? 'Custom exercise' : moveName(m)}
          close={() => open(undefined)}
        >
          {m.id === 'custom' && (
            <>
              <label className="field">
                Exercise name
                <input
                  maxLength={48}
                  value={m.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </label>
              <label className="field">
                Coaching cue
                <textarea
                  maxLength={240}
                  placeholder="How to do this movement"
                  value={m.cue}
                  onChange={(e) => update({ cue: e.target.value })}
                />
              </label>
            </>
          )}
          <div className="seg">
            {['Timed', 'Reps'].map((s, i) => (
              <button
                key={s}
                aria-pressed={!!i === !!m.reps}
                onClick={() => update(i ? { reps: m.reps || 5 } : { reps: 0, hold: 0, perSide: false })}
              >
                {s}
              </button>
            ))}
          </div>
          {m.reps > 0 && (
            <>
              <Quantity title="Reps" n={m.reps} change={(reps) => update({ reps })} min={1} max={200} />
              <label className="line check">
                Per side
                <input
                  type="checkbox"
                  checked={m.perSide}
                  onChange={(e) => update({ perSide: e.target.checked })}
                />
              </label>
              <Quantity
                title="Hold per rep (s)"
                n={m.hold}
                max={120}
                change={(hold) => update({ hold })}
              />
            </>
          )}
          <Quantity title="Work (s)" n={m.work} change={(work) => update({ work })} min={1} step={5} />
          <Quantity title="Rest (s)" n={m.rest} change={(rest) => update({ rest })} step={5} />
          <p className={tooShort ? 'warning' : 'note'}>
            {tooShort
              ? 'Increase work time to fit the holds.'
              : m.work + m.rest + ' sec interval · ' + target(m)}
          </p>
          <div className="line">
            {edit.index < r[edit.part].length ? (
              <button className="danger" onClick={() => commit()}>
                <Trash2 />
                Remove
              </button>
            ) : (
              <button className="back" onClick={() => open({ ...edit, m: undefined })}>
                Back
              </button>
            )}
            <button
              className="primary"
              disabled={tooShort || !moveName(m)?.trim()}
              onClick={() => commit(m)}
            >
              <Check />
              Done
            </button>
          </div>
        </Modal>
      )}
      {discard && (
        <Modal close={() => ask(false)} title="Discard changes?">
          <div className="line">
            <button className="danger" onClick={cancel}>
              Discard
            </button>
            <button className="secondary" onClick={() => ask(false)}>
              Keep editing
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}
