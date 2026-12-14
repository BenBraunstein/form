export const exercises = {
  push: {
    name: 'Push-up',
    muscles: 'Chest, triceps & shoulders',
    tips: [
      'Set your hands just wider than your shoulders. Extend your legs behind you.',
      'Breathe in and bend your elbows diagonally back. Lower your chest and hips together.',
      'Breathe out as you push the floor away. Keep a straight line from head to heels.',
    ],
    easier: 'Place your hands on a sturdy counter to reduce the load.',
  },
  squat: {
    name: 'Bodyweight squat',
    muscles: 'Thighs, glutes & core',
    tips: [
      'Stand with feet about shoulder-width apart, toes turned out slightly.',
      'Sit your hips back and bend your knees. Keep your heels down and knees tracking over your toes.',
      'Stop at a comfortable depth. Breathe out as you press through both feet to stand.',
    ],
    easier: 'Use a smaller bend or hold a fixed counter for support.',
  },
  bird: {
    name: 'Bird dog',
    muscles: 'Core, glutes & back',
    tips: [
      'Start on hands and knees, wrists under shoulders and knees under hips.',
      'Reach one arm forward and the opposite leg back. Keep hips level and your gaze down.',
      'Pause, return slowly and switch sides. Keep breathing without arching your lower back.',
    ],
    easier: 'Extend only one leg at a time and keep both hands down.',
  },
  march: {
    name: 'March in place',
    muscles: 'Full body',
    tips: [
      'Stand tall with feet hip-width apart. Let your shoulders relax.',
      'Lift one knee as the opposite arm swings forward. Keep the step small.',
      'Set your foot down softly and switch sides at an easy pace.',
    ],
    easier: 'Hold a counter and lift each heel just off the floor.',
  },
  rolls: {
    name: 'Shoulder rolls',
    muscles: 'Shoulders & upper back',
    tips: [
      'Stand comfortably with arms hanging loose and chin level.',
      'Lift your shoulders gently, roll them back and let them drop.',
      'Keep the circles slow. Switch direction halfway.',
    ],
    easier: 'Make smaller circles and keep your neck still.',
  },
  pull: {
    name: 'Face-down pull-down',
    muscles: 'Upper back & shoulders',
    tips: [
      'Lie face down with arms reaching overhead. Keep your neck relaxed and chest down.',
      'Slide or lift your hands slightly and draw your elbows toward your ribs.',
      'Pause briefly, then reach forward again without arching your back.',
    ],
    easier: 'Keep your hands in contact with the floor and shorten the reach.',
  },
  counter: {
    name: 'Counter push-up',
    muscles: 'Chest, triceps & shoulders',
    tips: [
      'Place your hands on a fixed, dry countertop, slightly wider than your shoulders.',
      'Step back until your body is straight. Bend your elbows back and lower your chest toward the edge.',
      'Press away to straighten your arms without letting your hips sag.',
    ],
    easier: 'Stand closer or use a wall.',
  },
  wall: {
    name: 'Wall W press',
    muscles: 'Shoulders & upper back',
    tips: [
      'Stand with your back against a wall. Bend your elbows so your arms form a W.',
      'Press both elbows gently back into the wall for three seconds. Keep your ribs down.',
      'Relax the pressure before the next repetition. Breathe normally.',
    ],
    easier: 'Lower your elbows to a comfortable height.',
  },
  bridge: {
    name: 'Glute bridge',
    muscles: 'Glutes & core',
    tips: [
      'Lie on your back with knees bent, feet flat and arms at your sides.',
      'Press your feet down and squeeze your glutes to lift your hips.',
      'Stop before your back arches. Lower your hips slowly to the mat.',
    ],
    easier: 'Lift just a few inches.',
  },
  plank: {
    name: 'Forearm plank',
    muscles: 'Core & shoulders',
    tips: [
      'Place your forearms on the floor with elbows under shoulders.',
      'Step back onto your toes and keep a straight line from head to heels.',
      'Hold while breathing steadily. Lower your knees before your hips sag.',
    ],
    easier: 'Keep your knees down throughout the hold.',
  },
  calf: {
    name: 'Calf raise',
    muscles: 'Calves',
    tips: [
      'Stand with your feet hip-width apart. Hold a fixed counter lightly.',
      'Lift both heels slowly. Keep the weight evenly across the balls of your feet.',
      'Pause at the top and lower your heels quietly.',
    ],
    easier: 'Use a smaller lift with both hands on the counter.',
  },
}
export type Exercise = keyof typeof exercises
export const ids = Object.keys(exercises) as Exercise[]
export type Demo = Exercise
export const demos = ['push', 'squat', 'bird'] as const
export const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const clock = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
export const duration = (seconds: number) => (seconds % 60 ? clock(seconds) : seconds / 60 + ' min')

export type Move = {
  id: Exercise | 'custom'
  name?: string
  cue?: string
  work: number
  rest: number
  reps: number
  hold: number
  perSide: boolean
}
export type Routine = {
  id: string
  name: string
  art: 'push' | 'squat' | 'bird'
  rounds: number
  warm: Move[]
  main: Move[]
  cool: Move[]
}
export type Step = Move & { round: number; target: string; seconds: number }
export type Plan = Routine & { steps: Step[] }
export const moveName = (m: Move) => (m.id === 'custom' ? m.name! : exercises[m.id].name)
export function target(m: Move) {
  if (!m.reps) return m.work + ' sec' + (m.id === 'plank' ? ' hold' : '')
  const repeat = m.perSide ? ' per side' : ''
  if (m.hold) return m.reps + ' × ' + m.hold + ' sec holds' + repeat
  return m.reps + (repeat || (m.reps === 1 ? ' rep' : ' reps'))
}
export function move(id: Move['id'], reps = 0, work = 40, rest = 20): Move {
  return {
    id,
    reps,
    work,
    rest,
    hold: id === 'wall' && reps ? 3 : 0,
    perSide: id === 'bird' && reps > 0,
  }
}
export function compile(r: Routine): Plan {
  const steps: Step[] = []
  function append(moves: Move[], round: number) {
    for (const m of moves) steps.push({ ...m, round, target: target(m), seconds: m.work + m.rest })
  }
  append(r.warm, 0)
  for (let i = 1; i <= r.rounds; i++) append(r.main, i)
  append(r.cool, -1)
  return { ...r, steps }
}
const warm = [move('march', 0, 60, 0), move('rolls', 0, 30, 0), move('squat', 0, 30, 0)]
export const upper = compile({
  id: 'upper',
  name: 'Upper Body',
  art: 'push',
  rounds: 2,
  warm,
  main: [move('push', 3), move('pull', 6), move('counter', 6), move('wall', 6)],
  cool: [],
})
export const lower = compile({
  id: 'lower',
  name: 'Core & Legs',
  art: 'squat',
  rounds: 2,
  warm,
  main: [
    move('squat', 8),
    move('bird', 4),
    move('bridge', 8),
    move('plank', 0, 10, 50),
    move('calf', 10),
  ],
  cool: [],
})
export const week = [upper, lower, null, upper, lower, null, null]
export const total = (p: Plan) => p.steps.reduce((sum, m) => sum + m.seconds, 0)
export const workLength = (s: Step) => s.work
export const preset: Record<Exercise, Move> = Object.fromEntries(
  [...upper.steps, ...lower.steps].map(({ id, work, reps, rest }) => [id, move(id, reps, work, rest)]),
) as Record<Exercise, Move>
export function uid() {
  return crypto.getRandomValues(new Uint32Array(3)).join('-')
}
