import { covers } from './art'
import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { exercises, type Demo } from './plan'
import type { studio } from './studio'
export function Trainer({
  id,
  compact,
  paused,
  reverse,
  hold,
}: {
  id: Demo
  compact?: boolean
  paused?: boolean
  reverse?: boolean
  hold?: number
}) {
  const cue = useRef<HTMLSpanElement>(null)
  const node = useRef<HTMLDivElement>(null)
  const view = useRef<ReturnType<typeof studio> | null>(null)
  const [highlight, tint] = useState(false)
  const [rate, speed] = useState(1)
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [status, report] = useState('loading')
  const settings = useRef({ rate, playing, reverse, hold, highlight })
  settings.current.highlight = highlight
  settings.current.reverse = reverse
  settings.current.hold = hold
  settings.current.playing = playing && !paused
  settings.current.rate = rate
  useEffect(() => {
    let cancelled = false
    report('loading')
    import('./studio')
      .then(({ studio }) => {
        if (cancelled || !node.current || !cue.current) return
        view.current = studio(node.current, id, settings.current, cue.current)
        report('live')
      })
      .catch(() => {
        if (!cancelled) report('fallback')
      })
    return () => {
      cancelled = true
      view.current?.dispose()
      view.current = null
    }
  }, [id])
  return (
    <section
      className={'stage' + (compact ? ' compact' : '')}
      aria-label={exercises[id].name + ' demonstration'}
    >
      <div className="viewport" ref={node}>
        {status !== 'live' && <img src={covers[id]} alt={exercises[id].name} />}
        <span className="cue" hidden={status !== 'live'} ref={cue} />
        <span className="hint">
          {status === 'loading'
            ? 'Loading 3D…'
            : status === 'fallback'
              ? '3D unavailable · Still preview'
              : !compact
                ? 'Drag to rotate · Pinch or scroll to zoom'
                : ''}
        </span>
      </div>
      {!compact && status === 'live' && (
        <button className="muscles" aria-pressed={highlight} onClick={() => tint(!highlight)}>
          {highlight ? 'Hide muscle areas' : 'Show muscle areas'}
        </button>
      )}
      {status === 'live' && (
        <div className="line stageControls">
          <button
            disabled={paused}
            onClick={() => play(!playing)}
            aria-label={playing ? 'Pause demo' : 'Play demo'}
          >
            {playing && !paused ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          {[0.5, 0.75, 1].map((n) => (
            <button key={n} aria-pressed={n === rate} onClick={() => speed(n)}>
              {n}×
            </button>
          ))}
          <button aria-label="Reset camera" onClick={() => view.current?.reset()}>
            <RotateCcw />
          </button>
        </div>
      )}
    </section>
  )
}
