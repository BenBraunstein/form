import { useState, useEffect } from 'react'
import { Download, Upload, Volume2 } from 'lucide-react'
import { parseBackup, type AudioMode, type Data, type Update } from './data'
import { speak, unlockSound } from './coach'
import { Modal } from './Modal'

interface Install extends Event {
  prompt: () => Promise<unknown>
}
let install: Install | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  install = e as Install
  window.dispatchEvent(new Event('forminstall'))
})
window.addEventListener('appinstalled', () => {
  install = undefined
  window.dispatchEvent(new Event('forminstall'))
})
function Installation() {
  const [prompt, set] = useState(install)
  const [ready, report] = useState(false)
  useEffect(() => {
    let live = true
    const refresh = () => set(install)
    window.addEventListener('forminstall', refresh)
    navigator.serviceWorker?.ready.then(() => {
      if (live) report(true)
    })
    return () => {
      live = false
      window.removeEventListener('forminstall', refresh)
    }
  }, [])
  return (
    <div className="note">
      <strong>
        {location.protocol === 'file:' ? 'Portable copy' : ready ? 'Available offline' : 'Install Form'}
      </strong>
      <p>
        {location.protocol === 'file:'
          ? 'Open the hosted HTTPS version to install. Export your data before switching.'
          : !isSecureContext
            ? 'Use HTTPS to install and enable offline access.'
            : matchMedia('(display-mode: standalone)').matches
              ? 'Form is running as an app.'
              : 'In Chrome on Android, open the menu and select Add to Home screen → Install.'}
      </p>
      {prompt && (
        <button
          className="link"
          onClick={() => {
            void prompt.prompt()
            install = undefined
            set(undefined)
          }}
        >
          <Download />
          Install app
        </button>
      )}
    </div>
  )
}
export function Settings({ data, update, close }: { data: Data; update: Update; close: () => void }) {
  const [backup, set] = useState<Data>()
  const [error, warn] = useState('')
  const modes: AudioMode[] = ['voice', 'chimes', 'silent']
  function sample(mode: AudioMode) {
    unlockSound()
    speak('Get ready. Three push-ups. Keep your body straight.', mode)
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    link.download = 'form-backup.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  return (
    <Modal title="Workout settings" close={close}>
      <b>Audio coaching</b>
      <div className="seg">
        {modes.map((mode) => (
          <button
            key={mode}
            aria-pressed={data.mode === mode}
            onClick={() => {
              update({ mode })
              sample(mode)
            }}
          >
            {mode === 'voice' ? 'Voice' : mode === 'chimes' ? 'Chimes' : 'Silent'}
          </button>
        ))}
      </div>
      {data.mode !== 'silent' && (
        <button className="link" onClick={() => sample(data.mode)}>
          <Volume2 />
          Test sound
        </button>
      )}
      {data.mode === 'voice' && (
        <small>
          Uses your device’s English voice. Offline speech depends on installed voices. Chimes play if
          speech fails.
        </small>
      )}
      {(
        [
          ['show', 'Show 3D demos', 'Display the trainer during workouts.'],
          ['prepare', 'Get ready', 'Count down three seconds before starting.'],
          ['vibrate', 'Vibration', 'Pulse at transitions where supported.'],
        ] as const
      ).map(([key, label, text]) => (
        <button
          key={key}
          className="line switch"
          role="switch"
          aria-checked={data[key]}
          onClick={() => update({ [key]: !data[key] })}
        >
          <span>
            {label}
            <small>{text}</small>
          </span>
          <i />
        </button>
      ))}
      <small>Form requests screen wake lock during workouts. Keep the app visible for cues.</small>
      <Installation />
      <b>Your data</b>
      <small>
        Routines, preferences and history stay in this browser. Export to move them to another device.
      </small>
      <div className="line backup">
        <button className="link" onClick={download}>
          <Download />
          Export
        </button>
        <label className="link row">
          <Upload />
          Import
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              e.target.value = ''
              try {
                set(parseBackup(await file.text()))
                warn('')
              } catch {
                set(undefined)
                warn('Choose a valid Form backup. Your data is unchanged.')
              }
            }}
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {backup && (
        <>
          <p>
            Replace this device’s data with {backup.routines.length} routines and {backup.logs.length}{' '}
            sessions?
          </p>
          <button
            className="primary"
            onClick={() => {
              update(backup)
              close()
              location.hash = 'Today'
            }}
          >
            Restore backup
          </button>
        </>
      )}
    </Modal>
  )
}
