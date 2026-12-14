import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  CircleCheck,
  Eye,
  EyeOff,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { exercises, clock, moveName, uid, type Plan } from './plan'
import { tick, jump, markDone, resting, type Clock } from './timer'
import { Trainer } from './Trainer'
import { Modal } from './Modal'

import { useCoach } from './coach'
import { dateKey, historyRecord, type Entry, type AudioMode } from './data'
function useKeepAwake(active: boolean) {
  const [failed, warn] = useState(false)
  useEffect(() => {
    if (!active) return
    let cancelled = false,
      lock: WakeLockSentinel | undefined
    const request = async () => {
      if (document.hidden || (lock && !lock.released)) return
      try {
        const current = await navigator.wakeLock.request('screen')
        if (cancelled) {
          await current.release()
          return
        }
        lock = current
        warn(false)
        current.addEventListener('release', () => {
          if (!cancelled && !document.hidden) warn(true)
        })
      } catch {
        if (!cancelled) warn(true)
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
  return active && failed
}
type Props = {
  plan: Plan
  exit: () => void
  show: boolean
  toggleDemo: () => void
  mode: AudioMode
  vibrate: boolean
  prepare: boolean
  record: (e: Entry) => void
  warning: string
  toggleSound: () => void
}
export function Player({
  plan,
  exit,
  show,
  toggleDemo,
  mode,
  toggleSound,
  vibrate,
  prepare,
  record,
  warning,
}: Props) {
  const { steps } = plan
  const [c, set] = useState<Clock>(() => ({
    index: 0,
    elapsed: prepare ? -3000 : 0,
    since: performance.now(),
    done: false,
  }))
  const [confirm, ask] = useState(false)
  const resume = useRef(false)
  const step = steps[c.index],
    next = steps[c.index + 1]
  const run = c.since !== null && !!step
  const rest = step && resting(step, c)
  const failed = useKeepAwake(run)
  useEffect(() => {
    if (!run) return
    const interval = setInterval(() => set((prev) => tick(steps, prev, performance.now())), 100)
    return () => clearInterval(interval)
  }, [run, steps])
  const prep = c.elapsed < 0
  const seconds = Math.floor(Math.max(c.elapsed, 0) / 1000)
  const remaining = step ? step.seconds - seconds : 0
  const countdown = prep ? Math.ceil(-c.elapsed / 1000) : rest ? remaining : (step?.work ?? 0) - seconds
  useCoach(step, next, c.index, run, prep, rest, countdown, mode, vibrate)
  const logged = useRef(false)
  const trained = Math.round((c.trained ?? 0) / 1000)
  const count = c.completed?.length ?? 0
  useEffect(() => {
    if (step || logged.current || !count) return
    logged.current = true
    const now = new Date()
    record({
      id: uid(),
      plan: plan.id,
      name: plan.name,
      at: now.getTime(),
      date: dateKey(now),
      elapsed: trained,
      finished: count === steps.length,
      completed: count,
      steps: steps.length,
      records: (c.completed ?? [])
        .filter((i) => !steps[i].reps || c.confirmed?.includes(i))
        .map((i) => historyRecord(steps[i])),
    })
  }, [step, c, plan, count, trained, record, steps])
  const finished = !step
  useEffect(() => {
    if (finished) return
    // A browser Back action pauses the session and asks before discarding it.
    history.pushState({ player: true }, '', location.href)
    const back = () => {
      history.pushState({ player: true }, '', location.href)
      requestStop()
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [finished])
  function requestStop() {
    set((prev) => {
      resume.current = prev.since !== null
      return { ...tick(steps, prev, performance.now()), since: null }
    })
    ask(true)
  }
  function cancel() {
    if (resume.current) set((prev) => ({ ...prev, since: performance.now() }))
    ask(false)
  }
  if (!step)
    return (
      <main className="complete">
        <CircleCheck size={66} />
        <h1>{count === steps.length ? 'Workout complete' : 'Session ended'}</h1>
        <p>
          {plan.name} · {clock(trained)} · {count} of {steps.length} intervals
        </p>
        <p>{warning || (count ? 'Saved to History' : 'No completed intervals to save.')}</p>
        <button onClick={exit} className="primary">
          Back to Today
        </button>
      </main>
    )
  const left = steps.slice(c.index + 1).reduce((n, x) => n + x.seconds, remaining)
  const focus = rest ? next : step
  const tip =
    focus &&
    (focus.id === 'custom'
      ? { name: moveName(focus), tips: [focus.cue || 'Follow your own movement cues.'] }
      : exercises[focus.id])
  const has3D = show && focus && focus.id !== 'custom'
  return (
    <main className={'player ' + (rest ? 'rest' : '')}>
      <div className="line playerTop">
        <button className="circle" onClick={requestStop} aria-label="Stop workout">
          <X />
        </button>
        <b>{plan.name}</b>
        <span>{clock(left)} left</span>
        <button aria-label={show ? 'Hide demos' : 'Show demos'} onClick={toggleDemo}>
          {show ? <Eye /> : <EyeOff />}
        </button>
        <button onClick={toggleSound} aria-label={mode !== 'silent' ? 'Mute cues' : 'Enable cues'}>
          {mode !== 'silent' ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
      <div
        className="progress"
        style={{ gap: steps.length > 50 ? 0 : undefined }}
        aria-label={'Step ' + (c.index + 1) + ' of ' + steps.length}
      >
        {steps.map((s, i) => (
          <i key={i} style={{ flex: s.seconds }}>
            <b
              style={{
                width:
                  (i < c.index ? 100 : i > c.index ? 0 : Math.max(0, c.elapsed) / (s.seconds * 10)) +
                  '%',
              }}
            />
          </i>
        ))}
      </div>
      {failed && (
        <small className="warning">Screen wake lock unavailable. Keep your screen on manually.</small>
      )}
      <div className="perform">
        <section className="timer">
          <div className="label" aria-live="polite">
            {!run
              ? 'Paused'
              : prep
                ? 'Get ready'
                : rest
                  ? 'Rest'
                  : step.round === -1
                    ? 'Cooldown'
                    : step.round
                      ? 'Round ' + step.round + ' of ' + plan.rounds
                      : 'Warm-up'}
          </div>
          <h1>{rest ? 'Take a breather' : moveName(step)}</h1>
          <strong>{rest ? 'Rest until the next cue' : step.target}</strong>
          <div className="count">{clock(countdown)}</div>
          {step.reps > 0 && !rest && !prep ? (
            <button className="secondary done" disabled={!run} onClick={() => set(markDone)}>
              <Check />
              Finished reps
            </button>
          ) : (
            <span className="roundInfo">
              {rest ? 'Interval rest' : 'Step ' + (c.index + 1) + ' of ' + steps.length}
            </span>
          )}
        </section>
        <section className={'instructions ' + (has3D ? 'live' : '')}>
          {focus && tip ? (
            <>
              {rest && <strong>Up next · {tip.name}</strong>}
              {show && focus.id !== 'custom' ? (
                <>
                  <Trainer
                    key={focus.id}
                    id={focus.id}
                    compact
                    paused={!run}
                    reverse={focus.id === 'rolls' && !rest ? seconds >= focus.work / 2 : undefined}
                    hold={focus.hold || undefined}
                  />
                  <p>{tip.tips[1]}</p>
                </>
              ) : (
                <ol>
                  {tip.tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <h2>Last rest. Breathe slowly.</h2>
          )}
        </section>
      </div>
      <div className="controls row">
        <button
          disabled={!c.index}
          aria-label="Previous step"
          onClick={() => set((prev) => jump(prev, -1, performance.now()))}
        >
          <SkipBack fill="currentColor" />
        </button>
        <button
          className="primary"
          aria-label={run ? 'Pause' : 'Resume'}
          onClick={() =>
            set({ ...tick(steps, c, performance.now()), since: run ? null : performance.now() })
          }
        >
          {run ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button aria-label="Next step" onClick={() => set((prev) => jump(prev, 1, performance.now()))}>
          <SkipForward fill="currentColor" />
        </button>
      </div>
      <div className="upNext line">
        <span>
          {rest ? 'After rest' : 'Up next'} <ChevronRight /> <b>{next ? moveName(next) : 'Finish'}</b>
        </span>
        {next?.target}
      </div>
      {confirm && (
        <Modal close={cancel} title="Stop workout?">
          <p>This unfinished workout will be discarded.</p>
          <div className="actions row">
            <button onClick={exit} className="secondary danger">
              Stop
            </button>
            <button className="primary" onClick={cancel}>
              Keep going
            </button>
          </div>
        </Modal>
      )}
    </main>
  )
}
