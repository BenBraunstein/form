import { useState } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Trash2, Trophy } from 'lucide-react'
import { dateKey, type Data, type Update, type Entry } from './data'
import { clock, dow } from './plan'
import { Modal } from './Modal'

export function History({ data, update, today }: { data: Data; update: Update; today: Date }) {
  const [current, change] = useState(today)
  const [day, filter] = useState('')
  const [entry, inspect] = useState<Entry>()
  const [remove, ask] = useState(false)
  const month = (n = 0) => new Date(current.getFullYear(), current.getMonth() + n, 1)
  const start = month()
  const first = (start.getDay() + 6) % 7
  const days = new Date(month(1).getTime() - 1).getDate()
  const { logs } = data
  const completed = logs.filter((l) => l.finished)
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  const thisWeek = completed.filter((l) => l.date >= dateKey(monday) && l.date <= dateKey(today))
  const records = new Map<string, Entry['records'][number]>()
  for (const log of logs)
    for (const rec of log.records) {
      const key = rec.name + rec.unit
      if ((records.get(key)?.amount ?? 0) < rec.amount) records.set(key, rec)
    }
  const shown = logs.filter((l) => l.date.startsWith(day || dateKey(start).slice(0, 7)))
  function shift(n: number) {
    change(month(n))
    filter('')
  }
  return (
    <div className="narrow">
      <h1>History</h1>
      <div className="stats">
        <div>
          <strong>{completed.length}</strong>Workouts
        </div>
        <div>
          <strong>{Math.round(logs.reduce((n, l) => n + l.elapsed, 0) / 60)}</strong>Total min
        </div>
        <div>
          <strong>{thisWeek.length}</strong>This week
        </div>
      </div>
      <div className="line title">
        <h2>{start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
        <div className="row">
          <button className="circle" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <button className="circle" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="month">
        {dow.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(start.getFullYear(), start.getMonth(), i + 1)
          const key = dateKey(date),
            done = completed.some((l) => l.date === key)
          return (
            <button
              key={key}
              style={i ? {} : { gridColumn: first + 1 }}
              className={done ? 'finished' : logs.some((l) => l.date === key) ? 'partial' : ''}
              aria-label={date.toDateString() + (done ? ' completed' : '')}
              aria-current={key === dateKey(today) ? 'date' : undefined}
              aria-pressed={day === key}
              onClick={() => filter(day === key ? '' : key)}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="line title">
        <h2>{day ? 'Selected day' : 'Sessions'}</h2>
        {day && (
          <button className="link" onClick={() => filter('')}>
            Show month
          </button>
        )}
      </div>
      {shown.length ? (
        <div className="list">
          {shown.map((l) => (
            <button
              key={l.id}
              className="item"
              onClick={() => {
                inspect(l)
                ask(false)
              }}
            >
              {l.finished ? <Check color="var(--volt)" /> : <CalendarDays />}
              <span className="flex">
                {l.name}
                <small>
                  {new Date(l.at).toLocaleString('en-US', {
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}{' '}
                  · {l.completed}/{l.steps} intervals
                </small>
              </span>
              {clock(l.elapsed)}
              <ChevronRight />
            </button>
          ))}
        </div>
      ) : (
        <p className="note">
          {logs.length
            ? 'No sessions for this period.'
            : 'Finish your first workout to see it here. Green dates mark completed workouts. Blue dots mark partial sessions.'}
        </p>
      )}
      {records.size > 0 && (
        <>
          <h2 className="title">
            <Trophy /> Personal bests
          </h2>
          <p>
            Highest confirmed reps or longest timed interval for each move. Tap Finished reps during a
            set to confirm your target.
          </p>
          <div className="list">
            {[...records].map(([k, r]) => (
              <div key={k} className="item">
                <span className="flex">{r.name}</span>
                {r.amount} {r.unit}
              </div>
            ))}
          </div>
        </>
      )}
      {entry && (
        <Modal title={entry.name} close={() => inspect(undefined)}>
          <p>
            {new Date(entry.at).toLocaleDateString()} · {clock(entry.elapsed)} · {entry.completed} of{' '}
            {entry.steps} intervals
          </p>
          {entry.records.map((r, i) => (
            <div className="line result" key={i}>
              <span>{r.name}</span>
              <b>
                {r.amount} {r.unit}
              </b>
            </div>
          ))}
          {remove ? (
            <div className="line note">
              Delete this session?{' '}
              <button
                className="danger"
                onClick={() => {
                  update({ logs: logs.filter((l) => l.id !== entry.id) })
                  inspect(undefined)
                }}
              >
                Delete
              </button>
            </div>
          ) : (
            <button className="danger addMove" onClick={() => ask(true)}>
              <Trash2 />
              Delete session
            </button>
          )}
        </Modal>
      )}
    </div>
  )
}
