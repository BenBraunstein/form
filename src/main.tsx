import { formCues } from './cues'
import { covers } from './art'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  Plus,
  Copy,
  Pencil,
  Trash2,
  History as HistoryIcon,
  ArrowRight,
  ArrowUpRight,
  Box,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  House,
  Layers,
  List,
  Play,
  Repeat2,
  Search,
  Settings2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  exercises,
  upper,
  lower,
  ids,
  dow,
  demos,
  total,
  compile,
  moveName,
  duration,
  uid,
  type Routine,
  type Exercise,
  type Plan,
} from './plan'
import { dateKey, original, useData, saveRoutine, type AudioMode, type Data } from './data'
import { History } from './History'
import { Settings } from './Settings'
import { Editor, blank } from './Editor'
import { quiet, unlockSound } from './coach'

import { Trainer } from './Trainer'
import { Player } from './Player'
import './style.css'
import './extras.css'
import { Modal } from './Modal'

type Tab = 'Today' | 'Routines' | 'Exercises' | 'History'
const tabs = { Today: House, Routines: Layers, Exercises: Box, History: HistoryIcon }
const weekday = (d: Date) => (d.getDay() + 6) % 7
function add(date: Date, n: number) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}
function same(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}
function dateString(d: Date) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function appRoute() {
  const [tab = 'Today', plan, id] = location.hash.slice(1).split('/')
  return {
    tab: Object.hasOwn(tabs, tab) ? (tab as Tab) : 'Today',
    planId: plan,
    id: ids.find((i) => i === id),
  }
}
function go(path: string) {
  location.hash = path
}
function headerLink(title: string, action: () => void, label: string) {
  return (
    <div className="line title">
      <h2>{title}</h2>
      <button className="link" onClick={action}>
        {label} <ArrowRight size={16} />
      </button>
    </div>
  )
}
function App() {
  const [{ tab, planId, id }, setRoute] = useState(appRoute)
  const { data, update, warning } = useData()
  const plans = data.routines.map(compile)
  const week = data.schedule.map((id) => plans.find((p) => p.id === id) ?? null)
  const plan = plans.find((p) => p.id === planId)
  const [settings, setSettings] = useState(false)
  const [draft, edit] = useState<Routine>()
  const [lastMode, remember] = useState<AudioMode>('voice')
  function openEditor(item: Routine) {
    history.pushState({ editor: true }, '', location.href)
    edit(original(item))
    window.scrollTo(0, 0)
  }
  function remove(p: Plan) {
    update({
      routines: data.routines.filter((t) => t.id !== p.id),
      schedule: data.schedule.map((id) => (id === p.id ? null : id)),
    })
    go('Routines')
  }
  const [session, start] = useState<Plan>()
  const [today, setToday] = useState(new Date())
  const [chosen, choose] = useState<Date>()
  const date = chosen || today
  useEffect(() => {
    function route() {
      setRoute(appRoute())
      setSettings(false)
      window.scrollTo(0, 0)
    }
    const refresh = () => setToday(new Date())
    window.addEventListener('hashchange', route)
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60000)
    return () => {
      window.removeEventListener('hashchange', route)
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])
  function begin(p: Plan) {
    if (data.mode !== 'silent') unlockSound()
    start(p)
    window.scrollTo(0, 0)
  }
  const sound = data.mode !== 'silent'
  const audio = () => {
    if (sound) {
      remember(data.mode)
      quiet()
      update({ mode: 'silent' })
    } else {
      unlockSound()
      update({ mode: lastMode })
    }
  }
  const prefs = {
    show: data.show,
    toggleDemo: () => update({ show: !data.show }),
    mode: data.mode,
    toggleSound: audio,
    prepare: data.prepare,
    vibrate: data.vibrate,
  }
  if (draft)
    return (
      <Editor
        data={data}
        initial={draft}
        cancel={() => edit(undefined)}
        save={(item, days) => {
          update(saveRoutine(data, item, days))
          edit(undefined)
          go('Routines/' + item.id)
          window.scrollTo(0, 0)
        }}
      />
    )
  if (session)
    return (
      <Player
        plan={session}
        warning={warning}
        record={(entry) => update({ logs: [entry, ...data.logs] })}
        exit={() => {
          start(undefined)
          choose(undefined)
          go('Today')
        }}
        {...prefs}
      />
    )
  const preview = (p: Plan) => go(tab + '/' + p.id)
  const learn = (id: Exercise) => go(tab + '/' + (plan?.id ?? '') + '/' + id)
  return (
    <>
      <header>
        <div className="container bar">
          <button
            className="logo"
            aria-label="Form home"
            onClick={() => {
              choose(undefined)
              go('Today')
            }}
          >
            <img alt="" src={covers.logo} />
            FORM
          </button>
          <nav>
            {(Object.keys(tabs) as Tab[]).map((name) => {
              const Icon = tabs[name]
              return (
                <button
                  key={name}
                  aria-current={name === tab ? 'page' : undefined}
                  onClick={() => {
                    if (name === 'Today') choose(undefined)
                    go(name)
                  }}
                >
                  <Icon />
                  {name}
                </button>
              )
            })}
          </nav>
          <div className="row tools">
            <button aria-label={sound ? 'Mute cues' : 'Enable cues'} onClick={audio}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Settings" onClick={() => setSettings(true)}>
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="container" key={tab + (plan?.id || '') + id}>
        {warning && <p className="warning">{warning}</p>}
        {id ? (
          <Guide id={id} back={() => go(tab + (plan ? '/' + plan.id : ''))} />
        ) : plan ? (
          <Preview
            edit={openEditor}
            remove={remove}
            plan={plan}
            back={() => go(tab)}
            begin={begin}
            learn={learn}
          />
        ) : tab === 'Today' ? (
          <>
            <Schedule {...{ date, today, choose, week, data }} />
            <Hero {...{ date, today, begin, preview, week }} />
            {headerLink('My routines', () => go('Routines'), 'View all')}
            <Cards plans={plans.slice(0, 2)} preview={preview} schedule={data.schedule} />
            {headerLink('Exercise demos', () => go('Exercises'), 'View library')}
            <DemoCards learn={learn} />
          </>
        ) : tab === 'Routines' ? (
          <>
            <div className="line routineHead">
              <h1>My routines</h1>
              <button className="primary" onClick={() => openEditor(blank())}>
                <Plus /> New routine
              </button>
            </div>
            <Cards plans={plans} schedule={data.schedule} preview={preview} />
            {(!plans.some((p) => p.id === upper.id) || !plans.some((p) => p.id === lower.id)) && (
              <button
                className="link"
                onClick={() =>
                  update({
                    routines: [
                      ...data.routines,
                      ...[upper, lower].filter((p) => !plans.some((t) => t.id === p.id)).map(original),
                    ],
                  })
                }
              >
                Restore missing starter routines
              </button>
            )}
            <h2 className="title">Weekly plan</h2>
            <div className="list">
              {week.map((p, i) => {
                const line = (
                  <>
                    <b className="slot">{dow[i]}</b>
                    <div className="flex">{p?.name || (i === 2 ? 'Usual walk' : 'Rest day')}</div>
                    {p && (
                      <>
                        {duration(total(p))}
                        <ChevronRight />
                      </>
                    )}
                  </>
                )
                return p ? (
                  <button className="item" key={i} onClick={() => preview(p)}>
                    {line}
                  </button>
                ) : (
                  <div className="item muted" key={i}>
                    {line}
                  </div>
                )
              })}
            </div>
          </>
        ) : tab === 'History' ? (
          <History data={data} update={update} today={today} />
        ) : (
          <Library learn={learn} />
        )}
      </main>
      {settings && (
        <Settings
          data={data}
          update={update}
          close={() => {
            quiet()
            setSettings(false)
          }}
        />
      )}
    </>
  )
}
type Week = (Plan | null)[]
function Schedule({
  date,
  today,
  choose,
  week,
  data,
}: {
  date: Date
  today: Date
  choose: (d?: Date) => void
  week: Week
  data: Data
}) {
  const monday = add(date, -weekday(date))
  const sunday = add(monday, 6)
  const current = same(monday, add(today, -weekday(today)))
  return (
    <section aria-label="Workout calendar" className="schedule">
      <div className="line weekTitle">
        <div className="row">
          <CalendarDays size={18} />
          <b>{current ? 'This week' : monday.getFullYear()}</b>
          <span>
            {dateString(monday)} –{' '}
            {monday.getMonth() === sunday.getMonth() ? sunday.getDate() : dateString(sunday)}
          </span>
        </div>
        <div className="row">
          {!same(today, date) && (
            <button aria-label="Jump to today" className="link" onClick={() => choose()}>
              Today
            </button>
          )}
          <button aria-label="Previous week" onClick={() => choose(add(date, -7))}>
            <ChevronLeft />
          </button>
          <button aria-label="Next week" onClick={() => choose(add(date, 7))}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="days">
        {dow.map((day, i) => {
          const d = add(monday, i)
          return (
            <button
              key={day}
              aria-label={day + ' ' + dateString(d) + ' ' + (week[i]?.name || 'Rest')}
              aria-pressed={same(date, d)}
              onClick={() => choose(d)}
            >
              <span>{day}</span>
              <b>{d.getDate()}</b>
              {data.logs.some((l) => l.date === dateKey(d) && l.finished) ? (
                <Check className="dayDone" />
              ) : (
                <i className={week[i] ? 'on' : ''} />
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
function Meta({ plan }: { plan: Plan }) {
  return (
    <div className="meta">
      <span>
        <Clock3 />
        {duration(total(plan))}
      </span>
      <span>
        <Repeat2 />
        {plan.rounds} {plan.rounds === 1 ? 'round' : 'rounds'}
      </span>
      <span>
        <Dumbbell />
        {plan.main.length} {plan.main.length === 1 ? 'exercise' : 'exercises'}
      </span>
    </div>
  )
}
type Action = (p: Plan) => void
function Hero({
  date,
  today,
  begin,
  preview,
  week,
}: {
  week: Week
  date: Date
  today: Date
  begin: Action
  preview: Action
}) {
  const index = weekday(date)
  const scheduled = week[index]
  const upcoming = [1, 2, 3, 4, 5, 6, 7].map((n) => (index + n) % 7).find((i) => week[i])
  const plan = scheduled ?? (upcoming !== undefined ? week[upcoming] : null)
  if (!plan)
    return (
      <section className="hero">
        <div className="label">Your schedule</div>
        <h1>Rest day</h1>
        <button className="primary" onClick={() => go('Routines')}>
          Choose a routine
        </button>
      </section>
    )
  return (
    <section
      className={
        'hero ' + (plan.art === 'squat' ? 'lower' : 'upper') + (plan.name.length > 12 ? ' long' : '')
      }
      key={date.toDateString()}
    >
      <div className="art">
        <img src={covers[plan.art]} alt="" />
      </div>
      <div className="copy">
        <div className="label">
          <i />
          {!scheduled
            ? 'Recovery'
            : same(date, today)
              ? 'Today’s workout'
              : dow[index] + ' · ' + dateString(date)}
        </div>
        <h1>{scheduled ? plan.name : index === 2 ? 'Walk day' : 'Rest day'}</h1>
        {scheduled ? (
          <Meta plan={plan} />
        ) : (
          <p>
            Up next · {plan.name} on {dow[upcoming!]}
          </p>
        )}
      </div>
      <div className="row actions">
        <button className="primary" onClick={() => (scheduled ? begin(plan) : preview(plan))}>
          {scheduled ? <Play fill="currentColor" /> : <List />}
          {scheduled ? 'Start workout' : 'Next workout'}
        </button>
        <button className="secondary" onClick={() => (scheduled ? preview(plan) : go('Routines'))}>
          {scheduled ? 'Preview' : 'Routines'}
        </button>
      </div>
    </section>
  )
}
function Cards({
  preview,
  plans,
  schedule,
}: {
  preview: Action
  plans: Plan[]
  schedule: Data['schedule']
}) {
  if (!plans.length)
    return (
      <button className="link" onClick={() => go('Routines')}>
        Create a routine
      </button>
    )
  return (
    <div className="grid cards">
      {plans.map((p) => (
        <button key={p.id} className="card" onClick={() => preview(p)}>
          <img alt="" src={covers[p.art === 'push' ? 'upper' : p.art === 'bird' ? 'bird' : 'lower']} />
          <span className="label">
            {dow.filter((_, i) => schedule[i] === p.id).join(' · ') || 'On demand'}
          </span>
          <strong>{p.name}</strong>
          <span className="row details">
            <Clock3 />
            {duration(total(p))} <i /> {p.main.length} {p.main.length === 1 ? 'exercise' : 'exercises'}
          </span>
          <span className="circle">
            <ArrowUpRight />
          </span>
        </button>
      ))}
    </div>
  )
}
type Learn = (id: Exercise) => void
function DemoCards({ learn }: { learn: Learn }) {
  return (
    <div className="grid demos">
      {demos.map((id) => (
        <button key={id} className="demoCard" onClick={() => learn(id)}>
          <img src={covers[id]} alt="" />
          <span className="pill">
            <Box />
            3D
          </span>
          <span className="line">
            {exercises[id].name}
            <Play fill="currentColor" />
          </span>
        </button>
      ))}
    </div>
  )
}
function ExerciseRow({ id, detail, learn }: { id: Exercise; detail: string; learn: Learn }) {
  return (
    <button className="item" onClick={() => learn(id)}>
      <span className="thumb">{<img src={covers[id]} alt="" />}</span>
      <span className="flex">
        {exercises[id].name}
        <small>{detail}</small>
      </span>
      {
        <span className="pill">
          <Box />
          3D
        </span>
      }
      <ChevronRight />
    </button>
  )
}
function Library({ learn }: { learn: Learn }) {
  const [q, search] = useState('')
  const results = ids.filter((id) =>
    (exercises[id].name + ' ' + exercises[id].muscles).toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <>
      <h1>Exercise library</h1>
      <label className="search">
        <Search />
        <input
          type="search"
          placeholder="Search exercises or muscles"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!q && (
        <>
          <h2 className="title">Featured demos</h2>
          <DemoCards learn={learn} />
        </>
      )}
      <h2 className="title">
        {q ? 'Search results' : 'All exercises'} <em>{results.length}</em>
      </h2>
      <div className="list">
        {results.map((id) => (
          <ExerciseRow key={id} id={id} learn={learn} detail={exercises[id].muscles} />
        ))}
      </div>
      {!results.length && <p>Try another exercise or muscle group.</p>}
    </>
  )
}
type Back = { back: () => void }
function BackButton({ back }: Back) {
  return (
    <button onClick={back} className="back">
      <ArrowLeft />
      Back
    </button>
  )
}
function Preview({
  plan,
  back,
  begin,
  learn,
  edit,
  remove,
}: Back & { plan: Plan; begin: Action; learn: Learn; edit: (item: Routine) => void; remove: Action }) {
  const [deleting, ask] = useState(false)
  return (
    <div className="narrow">
      <BackButton back={back} />
      <div className="line previewHead">
        <div>
          <h1>{plan.name}</h1>
          <Meta plan={plan} />
        </div>
        <div className="start">
          <button className="primary" onClick={() => begin(plan)}>
            <Play fill="currentColor" /> Start workout
          </button>
        </div>
      </div>
      <div className="row editTools">
        <button className="secondary" onClick={() => edit(plan)}>
          <Pencil />
          Edit routine
        </button>
        <button
          className="secondary"
          onClick={() => edit({ ...plan, id: uid(), name: plan.name.slice(0, 41) + ' copy' })}
        >
          <Copy />
          Duplicate
        </button>
        <button className="circle" aria-label="Delete routine" onClick={() => ask(true)}>
          <Trash2 />
        </button>
      </div>
      {[0, 1, -1].map((n) => {
        const steps = plan.steps.filter((m) => m.round === n)
        if (!steps.length) return null
        return (
          <section key={n}>
            <h2 className="title">
              {n === 0 ? 'Warm-up' : n === 1 ? 'Main set' : 'Cooldown'}{' '}
              <em>
                {n === 1
                  ? plan.rounds + (plan.rounds === 1 ? ' round' : ' rounds')
                  : duration(steps.reduce((sum, m) => sum + m.seconds, 0))}
              </em>
            </h2>
            {n === 1 && <p>Stop with two good reps left. Tap Finished reps to start your rest early.</p>}
            <div className="list">
              {steps.map((s, i) => {
                const detail = s.target + '  ·  ' + s.seconds + ' sec interval'
                return s.id === 'custom' ? (
                  <div className="item" key={i}>
                    <span>
                      {moveName(s)}
                      <small>{detail}</small>
                      <small>{s.cue}</small>
                    </span>
                  </div>
                ) : (
                  <ExerciseRow key={i} id={s.id} detail={detail} learn={learn} />
                )
              })}
            </div>
          </section>
        )
      })}
      {deleting && (
        <Modal title="Delete routine?" close={() => ask(false)}>
          <p>This removes {plan.name} from your schedule. Your workout history stays saved.</p>
          <button className="danger addMove" onClick={() => remove(plan)}>
            Delete routine
          </button>
        </Modal>
      )}
    </div>
  )
}
function Guide({ id, back }: Back & { id: Exercise }) {
  const ex = exercises[id]
  return (
    <>
      <BackButton back={back} />
      <div className="guide">
        <div>
          <div className="label">3D demo</div>
          <h1>{ex.name}</h1>
          <p>{ex.muscles}</p>
        </div>
        <Trainer id={id} />
        <div>
          <h2>How to do it</h2>
          <ol>
            {ex.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ol>
          <div className="note formNotes">
            <strong>Form check</strong>
            <p>{formCues[id][0]}</p>
            <strong>Breathing</strong>
            <p>{formCues[id][1]}</p>
            <strong>Make it easier</strong>
            <br />
            {ex.easier}
          </div>
          <button className="secondary" onClick={back}>
            <Check />
            Got it
          </button>
        </div>
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline cache unavailable'))
}
