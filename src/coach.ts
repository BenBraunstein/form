import { useEffect, useRef } from 'react'
import { moveName, type Step } from './plan'
import type { AudioMode } from './data'
let context: AudioContext | undefined
export function unlockSound() {
  try {
    if (window.AudioContext) {
      context ??= new AudioContext()
      void context.resume().catch(() => {})
    }
    window.speechSynthesis?.getVoices()
  } catch {
    /* Visual timing is independent of device audio support. */
  }
}
function ding(hz: number) {
  if (!context) return
  const ctx = context,
    gain = ctx.createGain(),
    tone = ctx.createOscillator(),
    t = ctx.currentTime
  tone.frequency.value = hz
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.12, t + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.44)
  tone.connect(gain).connect(ctx.destination)
  tone.start(t)
  tone.stop(t + 0.5)
}
let speech: SpeechSynthesisUtterance | undefined
export function quiet() {
  speech = undefined
  window.speechSynthesis?.cancel()
}
export function speak(text: string, mode: AudioMode, tone = 880) {
  quiet()
  if (mode === 'silent') return
  if (mode === 'voice' && window.speechSynthesis && window.SpeechSynthesisUtterance) {
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      speech = utterance
      const local = window.speechSynthesis
        .getVoices()
        .find((v) => v.localService && v.lang.startsWith('en'))
      if (local) utterance.voice = local
      utterance.lang = local?.lang ?? 'en-US'
      utterance.onerror = () => {
        if (speech === utterance) ding(tone)
      }
      window.speechSynthesis.speak(utterance)
      return
    } catch {
      /* Use a tone when no voice can be started. */
    }
  }
  ding(tone)
}
const hints = {
  push: 'Keep your hips in line with your shoulders.',
  pull: 'Pull your elbows toward your ribs.',
  wall: 'Gently press back. Keep breathing.',
  squat: 'Keep your heels down.',
  march: 'Swing your opposite arm.',
  rolls: 'Roll slowly and relax your neck.',
  counter: 'Lower your chest to the edge.',
  plank: 'Keep breathing, hips level.',
  bridge: 'Lift without arching your back.',
  calf: 'Rise slowly and lower with control.',
  bird: 'Reach opposite arm and leg. Keep hips level.',
}
export function useCoach(
  step: Step | undefined,
  next: Step | undefined,
  index: number,
  run: boolean,
  prep: boolean,
  rest: boolean,
  remaining: number,
  mode: AudioMode,
  vibrate: boolean,
) {
  const last = useRef('')
  useEffect(() => quiet, [])
  useEffect(() => {
    const phase = !step ? 'end' : !run ? 'pause' : prep ? 'prep' : rest ? 'rest' : 'work'
    const key = [index, phase, mode].join()
    if (key !== last.current) {
      last.current = key
      if (phase === 'pause') {
        quiet()
        return
      }
      if (vibrate) navigator.vibrate?.(80)
      if (!step) return speak('Session ended. Take a moment to recover.', mode, 1318)
      if (prep) return speak('Get ready.', mode, 550)
      if (rest)
        return speak(remaining > 6 && next ? 'Rest. Next, ' + moveName(next) : 'Rest.', mode, 520)
      const instruction = step.id === 'custom' ? step.cue?.slice(0, 90) : hints[step.id]
      speak(
        moveName(step) +
          '. ' +
          step.target.replace('×', 'times').replace('sec', 'seconds') +
          '. ' +
          (step.work >= 10 && instruction ? instruction : ''),
        mode,
      )
    } else if (step && run && !prep) {
      if (step.id === 'rolls' && !rest && remaining === Math.floor(step.work / 2) && step.work >= 10)
        speak('Reverse direction.', mode, 690)
      if (next && remaining === 6 && !rest && !step.rest && step.work > 12 && mode === 'voice')
        speak('Up next, ' + moveName(next), mode)
      if (remaining <= 3 && remaining > 0 && (rest || step.work >= 6) && mode !== 'silent') ding(390)
    }
  }, [index, run, step, next, prep, rest, remaining, mode, vibrate])
}
