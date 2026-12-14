import type { Exercise } from './plan'
export const formCues: Record<Exercise, [string, string]> = {
  push: [
    'If your hips drop before your chest, use a higher hand position.',
    'Inhale as you lower. Exhale as you press up.',
  ],
  pull: [
    'Keep your forehead close to the mat. Avoid lifting your chest to pull farther.',
    'Breathe out as your elbows come back. Inhale as you reach.',
  ],
  squat: [
    'Watch for your heels lifting or knees tipping inward. Reduce the depth if either happens.',
    'Inhale on the way down. Exhale as you stand.',
  ],
  bird: [
    'Keep your waistband level. Reaching higher can twist your hips.',
    'Exhale as you reach. Inhale as you return.',
  ],
  march: [
    'Land quietly. Keep your chest upright as your knee rises.',
    'Breathe freely at an easy pace.',
  ],
  rolls: [
    'Let your shoulders move without pushing your head forward.',
    'Inhale as you lift, then exhale and relax.',
  ],
  bridge: [
    'Stop when knees, hips and shoulders line up. Pushing higher can arch your back.',
    'Exhale to lift. Inhale to lower.',
  ],
  calf: [
    'Keep weight across the balls of both feet. Avoid rolling onto the outside edges.',
    'Exhale as you rise. Inhale as you lower.',
  ],
  counter: [
    'Check that the counter is dry and fixed. Keep hips in line with your shoulders.',
    'Inhale as you lower. Exhale as you push away.',
  ],
  plank: [
    'Keep the back of your neck long. Lower your knees if your hips dip.',
    'Take easy, even breaths throughout the hold.',
  ],
  wall: [
    'Keep your ribs down. Release the pressure if your neck starts to tense.',
    'Breathe throughout each hold.',
  ],
}
