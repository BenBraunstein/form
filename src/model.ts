import * as T from 'three'
import type { Demo } from './plan'

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const { cos, sin, sqrt, PI } = Math
const up = v(0, 1)
const mix = (a: T.Vector3, b: T.Vector3, s: number) => a.clone().lerp(b, s)
const at = (a: T.Vector3, x: number, y: number, z = 0) => a.clone().add(v(x, y, z))
type Section = [number, number, number, number?]
// Elliptical cross sections along a bone. Each row is height, depth, width, offset.
function surface(rows: Section[], n = 28) {
  const pos: number[] = [],
    idx: number[] = []
  rows.forEach(([y, d, w, x = 0], j) => {
    for (let i = 0; i < n; i++) {
      const angle = (i * PI * 2) / n
      pos.push(x + d * cos(angle), y, w * sin(angle))
      const a = j * n + i,
        b = j * n + ((i + 1) % n)
      if (j) idx.push(a - n, a, b, b, b - n, a - n)
    }
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  return geometry
}
// Interpolate extra rings so the torso surface has enough vertices to sculpt on.
function densify(rows: Section[], ys: number[]): Section[] {
  return ys.map((y) => {
    let i = 0
    while (i < rows.length - 2 && rows[i + 1][0] < y) i++
    const a = rows[i],
      b = rows[i + 1],
      t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))),
      mixSection = (u: number, v: number) => u + (v - u) * t
    return [y, mixSection(a[1], b[1]), mixSection(a[2], b[2]), mixSection(a[3] ?? 0, b[3] ?? 0)]
  })
}
// Soft, compact muscle bump centred on a mirror pair of points.
function bump(z: number, y: number, zc: number, yc: number, wz: number, hy: number, p = 0.8) {
  const q = ((Math.abs(z) - zc) / wz) ** 2 + ((y - yc) / hy) ** 2
  return q < 1 ? (1 - q) ** p : 0
}
// Give the torso gentle athletic definition: flat pectorals, shallow abs and
// obliques in front, and a spine groove with shoulder blades and lats behind.
function torsoDetail(geometry: T.BufferGeometry, rows: Section[], n: number) {
  const pos = geometry.getAttribute('position') as T.BufferAttribute
  for (let j = 0; j < rows.length; j++) {
    const [y, d, w] = rows[j]
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = pos.getX(k),
        z = pos.getZ(k)
      if (x < 0) {
        const front = Math.min(1, -x / d),
          u = Math.abs(z) / w,
          side = Math.max(0, 1 - u * u),
          t = Math.min(1, Math.max(0, (y - 0.365) / 0.18)),
          lift = sin(PI * t) ** 0.75,
          pec = u >= 0.94 ? 0 : sin((PI * u) / 0.94) ** 0.7
        let push = lift * side * (0.003 + 0.015 * pec)
        for (const yc of [0.245, 0.29, 0.335]) push += 0.006 * bump(z, y, 0.032, yc, 0.028, 0.0225)
        const ot = Math.min(1, Math.max(0, (y - 0.16) / 0.2)),
          oblique = sin(PI * ot) * Math.max(0, 1 - Math.abs(u - 0.76) / 0.18)
        push += 0.0025 * oblique
        pos.setX(k, x - front * push)
      } else if (x > 0) {
        const back = Math.min(1, x / d),
          st = Math.min(1, Math.max(0, (y - 0.12) / 0.46)),
          groove = 0.0048 * Math.exp(-((z / 0.015) ** 2)) * sin(PI * st) ** 0.5,
          et = Math.min(1, Math.max(0, (y - 0.13) / 0.32)),
          erector = 0.0036 * Math.exp(-(((Math.abs(z) - 0.034) / 0.021) ** 2)) * sin(PI * et) ** 0.5,
          scapula = 0.0045 * bump(z, y, 0.076, 0.455, 0.052, 0.064),
          lat = 0.0042 * bump(z, y, 0.086, 0.33, 0.058, 0.11)
        pos.setX(k, x + back * (erector + scapula + lat - groove))
      } else pos.setX(k, x)
    }
  }
  pos.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

// Slightly fuller muscle bellies on the limbs: quads and biceps in front,
// calves and triceps behind, tapering smoothly into the joints.
function sculptLimb(
  geometry: T.BufferGeometry,
  rows: Section[],
  n: number,
  front: { yc: number; wy: number; amp: number },
  back: { yc: number; wy: number; amp: number },
) {
  const pos = geometry.getAttribute('position') as T.BufferAttribute
  for (let j = 0; j < rows.length; j++) {
    const [y, d] = rows[j],
      fy = Math.exp(-(((y - front.yc) / front.wy) ** 2)),
      by = Math.exp(-(((y - back.yc) / back.wy) ** 2))
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        x = pos.getX(k)
      if (x > 0) pos.setX(k, x + front.amp * fy * Math.min(1, x / d) ** 1.6)
      else if (x < 0) pos.setX(k, x - back.amp * by * Math.min(1, -x / d) ** 1.6)
    }
  }
  pos.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}
function material(color: number, roughness = 0.52) {
  return new T.MeshStandardMaterial({ color, roughness, metalness: 0.12 })
}
function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function mesh(g: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  g.add(m)
  return m
}
// Two-bone inverse kinematics, using a bend direction to keep the elbows behind the wrists.
function solve(a: T.Vector3, b: T.Vector3, pole: T.Vector3, l1 = 0.31, l2 = 0.268) {
  const u = b.clone().sub(a)
  const dist = u.length()
  u.normalize()
  const along = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist)
  const radial = pole.addScaledVector(u, -u.dot(pole)).normalize()
  return a
    .clone()
    .addScaledVector(u, along)
    .addScaledVector(radial, sqrt(Math.max(0, l1 * l1 - along * along)))
}
function connect(g: T.Group, a: T.Vector3, b: T.Vector3) {
  const dir = b.clone().sub(a)
  g.position.copy(a)
  g.scale.y = dir.length()
  g.quaternion.setFromUnitVectors(up, dir.normalize())
}

export function mannequin(parent: T.Scene, id: Demo) {
  const root = joint(parent)
  const skin = material(0x969b9e, 0.44),
    fabric = material(0x181b21, 0.76),
    band = material(0x303236),
    rubber = material(0x46494c)
  const trim = material(0xbbf53b)
  // Tag regions separately so the guide can tint them without touching the pose.
  const regions: { mesh: T.Mesh; normal: T.Material; lit: T.MeshStandardMaterial }[] = []
  const tag = (part: T.Mesh, exercises: Demo[]) => {
    if (exercises.includes(id))
      regions.push({ mesh: part, normal: part.material as T.Material, lit: material(0x95c938) })
    return part
  }
  const sphere = new T.SphereGeometry(1, 28, 18)
  function oval(
    g: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    d: number,
    h: number,
    w: number,
  ) {
    const o = mesh(g, sphere, m, x, y, z)
    o.scale.set(d, h, w)
    return o
  }
  const body = joint(root)
  const torsoRows = densify(
    [
      [-0.055, 0.09, 0.12],
      [0.054, 0.113, 0.144],
      [0.14, 0.095, 0.126],
      [0.21, 0.096, 0.122],
      [0.29, 0.111, 0.14],
      [0.39, 0.126, 0.172],
      [0.45, 0.127, 0.18],
      [0.51, 0.112, 0.188],
      [0.55, 0.09, 0.192],
      [0.58, 0.07, 0.161],
      [0.61, 0.062, 0.098, 0.008],
      [0.65, 0.056, 0.061, 0.006],
    ],
    [
      -0.055, 0.054, 0.12, 0.14, 0.155, 0.17, 0.185, 0.2, 0.215, 0.23, 0.245, 0.26, 0.275,
      0.29, 0.305, 0.32, 0.335, 0.35, 0.365, 0.38, 0.395, 0.41, 0.425, 0.44, 0.455, 0.47,
      0.485, 0.5, 0.515, 0.53, 0.545, 0.56, 0.58, 0.61, 0.65,
    ],
  )
  const torsoSegments = 96
  tag(
    mesh(body, torsoDetail(surface(torsoRows, torsoSegments), torsoRows, torsoSegments), skin),
    ['plank', 'bird', 'push', 'counter', 'rolls', 'wall', 'pull'],
  )
  tag(oval(body, fabric, 0.013, 0.013, 0, 0.135, 0.133, 0.156), ['bridge', 'squat', 'bird'])
  mesh(
    body,
    surface([
      [0.083, 0.117, 0.155],
      [0.117, 0.108, 0.143],
      [0.137, 0.104, 0.136],
    ]),
    fabric,
  )
  mesh(
    body,
    surface([
      [0.125, 0.108, 0.141],
      [0.134, 0.106, 0.139],
    ]),
    band,
  )
  oval(body, skin, 0, 0.646, 0, 0.063, 0.106, 0.062)
  const head = joint(body, -0.01, 0.66)
  mesh(
    head,
    surface([
      [-0.016, 0.015, 0.027, -0.071],
      [-0.008, 0.043, 0.046, -0.05],
      [0.011, 0.059, 0.06, -0.034],
      [0.056, 0.079, 0.078, -0.012],
      [0.088, 0.097, 0.084, 0.001],
      [0.117, 0.104, 0.086, 0.001],
      [0.15, 0.093, 0.081, 0.006],
      [0.175, 0.077, 0.071, 0.009],
      [0.195, 0.05, 0.049, 0.01],
      [0.205, 0.018, 0.016, 0.01],
      [0.206, 0, 0, 0.01],
    ]),
    skin,
  )
  oval(head, skin, -0.093, 0.064, 0, 0.014, 0.025, 0.014).rotation.z = -0.28
  const legs = ([-1, 1] as const).map((s) => {
    oval(head, skin, 0.004, 0.078, s * 0.081, 0.016, 0.027, 0.009)
    const upper = joint(root),
      fore = joint(root),
      hand = joint(root)
    const shoulder = oval(root, skin, 0, 0, 0, 0.087, 0.086, 0.081)
    tag(shoulder, ['push', 'counter', 'plank', 'rolls', 'wall', 'pull'])
    const upperRows = densify(
      [
        [-0.2, 0.012, 0.01],
        [-0.14, 0.061, 0.06],
        [0, 0.082, 0.078],
        [0.15, 0.079, 0.077],
        [0.33, 0.066, 0.065],
        [0.56, 0.064, 0.058],
        [0.76, 0.051, 0.047],
        [0.94, 0.042, 0.04],
        [1.08, 0.026, 0.027],
        [1.12, 0, 0],
      ],
      [-0.2, -0.14, -0.07, 0, 0.08, 0.15, 0.25, 0.33, 0.44, 0.56, 0.66, 0.76, 0.85, 0.94, 1.01, 1.08, 1.12],
    )
    const limbSide = 36
    tag(
      mesh(
        upper,
        sculptLimb(
          surface(upperRows, limbSide),
          upperRows,
          limbSide,
          { yc: 0.38, wy: 0.2, amp: 0.008 },
          { yc: 0.36, wy: 0.2, amp: 0.0052 },
        ),
        skin,
      ),
      ['push', 'counter', 'march'],
    )
    mesh(
      fore,
      surface([
        [-0.13, 0, 0],
        [-0.08, 0.035, 0.037],
        [0.03, 0.046, 0.044],
        [0.19, 0.053, 0.048],
        [0.32, 0.05, 0.046],
        [0.56, 0.038, 0.038],
        [0.88, 0.026, 0.03],
        [1, 0.026, 0.031],
        [1.08, 0.016, 0.018],
        [1.1, 0, 0],
      ]),
      skin,
    )
    mesh(
      fore,
      surface([
        [0.79, 0.031, 0.035],
        [0.925, 0.029, 0.034],
      ]),
      band,
    )
    mesh(
      fore,
      surface([
        [0.815, 0.0315, 0.0355],
        [0.835, 0.0315, 0.0355],
      ]),
      trim,
    )
    // Palm and fingers point along -X when braced on the ground.
    oval(hand, skin, -0.036, -0.012, 0, 0.064, 0.025, 0.047)
    oval(hand, skin, -0.016, 0.002, 0, 0.037, 0.034, 0.034)
    for (let i = 0; i < 4; i++) {
      const len = [0.088, 0.096, 0.089, 0.073][i],
        z = s * (i - 1.5)
      oval(hand, skin, -0.075 - len / 2, -0.026, z * 0.024, len / 2 + 0.01, 0.012, 0.011).rotation.y =
        z * 0.11
    }
    oval(hand, skin, -0.062, -0.019, -s * 0.051, 0.049, 0.016, 0.016).rotation.y = -s * 0.63
    const thigh = joint(root),
      shin = joint(root),
      foot = joint(root)
    const thighRows = densify(
      [
        [-0.12, 0.03, 0.04],
        [0, 0.112, 0.098],
        [0.25, 0.112, 0.095],
        [0.5, 0.098, 0.079],
        [0.72, 0.078, 0.068],
        [0.94, 0.062, 0.058],
        [1, 0.062, 0.057],
        [1.1, 0.035, 0.032],
        [1.14, 0, 0],
      ],
      [-0.12, 0, 0.25, 0.5, 0.6, 0.68, 0.72, 0.8, 0.88, 0.94, 1, 1.08, 1.1, 1.14],
    )
    mesh(
      thigh,
      sculptLimb(
        surface(thighRows, limbSide),
        thighRows,
        limbSide,
        { yc: 0.78, wy: 0.17, amp: 0.0065 },
        { yc: 0.78, wy: 0.17, amp: 0.0045 },
      ),
      skin,
    )
    mesh(
      thigh,
      surface([
        [-0.23, 0, 0],
        [-0.18, 0.073, 0.068],
        [0, 0.121, 0.108],
        [0.16, 0.127, 0.111],
        [0.42, 0.114, 0.101],
        [0.595, 0.105, 0.092],
        [0.6, 0.088, 0.077],
      ]),
      fabric,
    )
    mesh(
      thigh,
      surface([
        [0.55, 0.109, 0.095],
        [0.59, 0.107, 0.094],
      ]),
      band,
    )
    const shinRows = densify(
      [
        [-0.1, 0, 0],
        [0, 0.06, 0.056],
        [0.2, 0.071, 0.059],
        [0.36, 0.073, 0.06],
        [0.56, 0.054, 0.046],
        [0.83, 0.033, 0.032],
        [1, 0.034, 0.032],
        [1.07, 0, 0],
      ],
      [-0.1, 0, 0.1, 0.2, 0.28, 0.36, 0.46, 0.56, 0.68, 0.83, 0.92, 1, 1.07],
    )
    mesh(
      shin,
      sculptLimb(
        surface(shinRows, limbSide),
        shinRows,
        limbSide,
        { yc: 0.28, wy: 0.16, amp: 0.0015 },
        { yc: 0.3, wy: 0.16, amp: 0.006 },
      ),
      skin,
    )
    mesh(
      shin,
      surface([
        [0.79, 0.039, 0.038],
        [0.98, 0.038, 0.036],
      ]),
      fabric,
    )
    mesh(
      shin,
      surface([
        [0.79, 0.04, 0.039],
        [0.81, 0.04, 0.039],
      ]),
      trim,
    )
    const shoe = joint(foot)
    mesh(
      shoe,
      surface([
        [-0.09, 0, 0, -0.063],
        [-0.09, 0.107, 0.039, -0.063],
        [-0.085, 0.134, 0.057, -0.068],
        [-0.062, 0.14, 0.06, -0.07],
        [-0.059, 0.13, 0.054, -0.07],
      ]),
      rubber,
    )
    mesh(
      shoe,
      surface([
        [-0.065, 0.137, 0.059, -0.068],
        [-0.038, 0.136, 0.058, -0.068],
        [-0.022, 0.113, 0.055, -0.049],
        [0.007, 0.081, 0.052, -0.021],
        [0.033, 0.057, 0.046, 0.002],
        [0.036, 0.036, 0.033],
      ]),
      fabric,
    )
    for (let j = 0; j < 4; j++)
      oval(shoe, band, -0.074 - j * 0.012, 0.014 - j * 0.006, 0, 0.006, 0.005, 0.041)
    tag(shin.children[0] as T.Mesh, ['calf'])
    tag(thigh.children[0] as T.Mesh, ['march', 'squat', 'bridge'])
    tag(thigh.children[1] as T.Mesh, ['march', 'squat'])
    return { s, shoulder, upper, fore, hand, thigh, shin, foot }
  })

  // World coordinates are metres. Props have the same contact planes as the hands.
  if (id === 'counter' || id === 'calf') {
    const x = id === 'counter' ? -0.79 : -0.56,
      height = id === 'counter' ? 0 : 0.15
    mesh(root, new T.BoxGeometry(0.55, 0.055, 0.95), band, x, 0.8525 + height)
    mesh(root, new T.BoxGeometry(0.45, 0.011, 0.95), trim, x + 0.05, 0.823 + height)
    for (const side of [-1, 1])
      mesh(
        root,
        new T.BoxGeometry(0.07, 0.82 + height, 0.08),
        fabric,
        x + 0.1,
        0.41 + height / 2,
        side * 0.38,
      )
  }
  if (id === 'wall') {
    const wall = new T.MeshStandardMaterial({
      color: 0x8da095,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const surface = mesh(root, new T.PlaneGeometry(1.45, 2.05), wall, 0.146, 1.025)
    surface.rotation.y = -PI / 2
    surface.castShadow = false
    for (const side of [-1, 1])
      mesh(root, new T.BoxGeometry(0.01, 2.05, 0.01), band, 0.15, 1.025, side * 0.725)
  }
  root.addEventListener('removed', () => regions.forEach(({ lit }) => lit.dispose()))
  return (time: number, reverse?: boolean, hold = 3, highlight = false) => {
    for (const part of regions) part.mesh.material = highlight ? part.lit : part.normal
    const squat = id === 'squat',
      bird = id === 'bird'
    const cycle =
      time / (bird ? 4 : id === 'march' ? 1.45 : id === 'rolls' ? 2.5 : id === 'wall' ? 1.6 + hold : 3.6)
    const bend = 0.5 - 0.5 * cos(cycle * 2 * PI)
    const reach = Math.min(1, bend * 1.17)
    const shinAngle = 0.06 + 0.54 * bend
    const thighAngle = 0.06 + 1.36 * bend
    const ankle = v(0.0, 0.09)
    const knee = at(ankle, -0.426 * sin(shinAngle), 0.426 * cos(shinAngle))
    let hip = at(knee, 0.44 * sin(thighAngle), 0.44 * cos(thighAngle))
    let tilt = 0.035 + bend * 0.57
    const heel = v(0.81, 0.208)
    const wave = 2 * PI * cycle
    const press = Math.min(1, (Math.min(cycle % 1, 1 - (cycle % 1)) * (1.6 + hold)) / 0.8)
    const standing = ['march', 'rolls', 'calf', 'wall'].includes(id)
    const rise = id === 'calf' ? bend * 0.48 : 0
    const roll = id === 'rolls'
    const rollX = roll ? 0.043 * sin(wave) * ((reverse ?? Math.floor(cycle / 5) % 2 === 1) ? -1 : 1) : 0
    const rollY = roll ? 0.055 * bend : 0
    if (standing) {
      tilt = id === 'calf' ? 0.19 : 0
      hip = v(
        id === 'wall' ? 0.004 : -0.19 * (1 - cos(rise)) - 0.073 * sin(rise),
        0.956 + 0.19 * sin(rise) - 0.073 * (1 - cos(rise)),
      )
    } else if (id === 'pull') {
      tilt = PI / 2
      hip = v(0.19, 0.15)
    } else if (id === 'bridge') {
      const angle = 0.57 * bend
      tilt = -PI / 2 - angle
      hip = v(0.36 - 0.56 * cos(angle), 0.136 + 0.56 * sin(angle))
    } else if (id === 'counter') {
      heel.set(0.525, 0.09, 0)
      tilt = 0.495 + 0.17 * bend
      hip = at(heel, -0.866 * sin(tilt), 0.866 * cos(tilt))
    } else if (id === 'plank') {
      tilt = PI / 2 - 0.109 - 0.003 * sin(wave)
      hip = at(heel, -0.866 * sin(tilt), 0.866 * cos(tilt))
    } else if (bird) {
      hip = v(0.27, 0.515)
      tilt = 1.395
    } else if (!squat) {
      tilt = PI / 2 - Math.asin((0.389 - 0.352 * bend) / 1.426)
      hip = at(heel, -0.866 * sin(tilt), 0.866 * cos(tilt))
    }
    body.position.copy(hip)
    body.rotation.z = tilt
    head.rotation.z = squat
      ? -tilt * 0.7
      : id === 'bridge'
        ? -PI / 2 - tilt
        : id === 'pull'
          ? -0.16
          : -0.035
    head.position.x = id === 'bridge' ? 0.015 - 0.082 * bend : -0.01
    for (const { s, shoulder, upper, fore, hand, thigh, shin, foot } of legs) {
      const sh = at(hip, -0.56 * sin(tilt) + rollX, 0.56 * cos(tilt) + rollY, s * 0.182)
      const h = at(hip, 0, 0, s * 0.094)
      let k: T.Vector3, a: T.Vector3, e: T.Vector3, w: T.Vector3
      shoulder.position.copy(sh)
      if (standing) {
        const swing = id === 'march' ? sin(wave) * s : 0
        const kneeLift = Math.max(0, swing) ** 2 * 0.88
        k = at(h, -0.44 * sin(kneeLift), -0.44 * cos(kneeLift), s * 0.017)
        a = at(k, 0.426 * sin(kneeLift * 0.32), -0.426 * cos(kneeLift * 0.32))
        foot.rotation.z = -rise + kneeLift * 0.15
        if (id === 'wall') {
          e = at(sh, 0.045 + press * 0.045, -0.194, s * 0.223)
          w = at(e, -0.036, 0.246, s * 0.102)
          hand.rotation.set((s * PI) / 2, 0, -1.57, 'ZXY')
        } else if (id === 'calf') {
          w = v(-0.291, 1.069, s * 0.19)
          e = solve(sh, w, v(0.8, -1, s * 0.16))
          hand.rotation.z = 0
        } else {
          const angle = swing * 0.48 + 0.1
          e = at(sh, 0.31 * sin(angle), -0.31 * cos(angle), s * 0.046)
          const elbow = angle - (id === 'march' ? 1.05 : 0.22)
          w = at(e, 0.268 * sin(elbow), -0.268 * cos(elbow))
          hand.rotation.set((s * PI) / 2, 0, PI / 2 + elbow, 'ZXY')
        }
      } else if (id === 'pull') {
        k = at(h, 0.44, -0.075, s * 0.02)
        a = at(k, 0.426, -0.005)
        foot.rotation.z = PI - 0.05
        const sweep = bend * 2.17
        e = at(sh, -0.31 * cos(sweep), -0.044, s * 0.31 * sin(sweep))
        w = at(e, -0.26, -0.018, s * 0.02)
        hand.rotation.z = 0
      } else if (id === 'bridge') {
        a = v(-0.7, 0.09, s * 0.132)
        k = solve(h, a, v(0, 1, 0), 0.44, 0.426)
        foot.rotation.z = 0
        e = at(sh, -0.297, -0.079, s * 0.064)
        w = at(e, -0.264, -0.018, s * 0.039)
        hand.rotation.z = 0
      } else if (id === 'plank' || id === 'counter') {
        a = at(heel, 0, 0, s * 0.1)
        k = mix(h, a, 0.51)
        if (id === 'plank') {
          foot.rotation.z = PI / 2
          e = v(sh.x, 0.052, s * 0.19)
          w = at(e, -0.268, -0.013)
        } else {
          foot.rotation.z = 0
          w = v(-0.535, 0.919, s * 0.246)
          e = solve(sh, w, v(0.6, -1, s * 0.65))
        }
        hand.rotation.z = 0
      } else if (squat) {
        k = at(knee, 0, 0, s * (0.158 + 0.034 * bend))
        a = at(ankle, 0, 0, s * 0.177)
        foot.rotation.set(0, s * 0.15, 0)
        w = at(sh, -0.31, 0.015, s * -0.158)
        e = solve(sh, w, v(-0.12, -1, s * 0.15))
        hand.rotation.set(s * 1.57, 0, -1.07, 'ZXY')
      } else if (bird) {
        const arm = s === (Math.floor(cycle) % 2 ? 1 : -1) ? reach : 0
        const leg = reach - arm
        // Fixed-length opposing limbs rotate up together. Supporting knee and hand stay planted.
        const lift = (leg * PI) / 2
        k = at(h, 0.45 * sin(lift), -0.45 * cos(lift))
        a = at(k, 0.425, 0.004)
        foot.rotation.set(0, 0, PI - 0.04 - leg * 0.72)
        e = at(sh, -0.31 * sin((arm * PI) / 2), -0.31 * cos((arm * PI) / 2))
        w = at(e, -0.265 * sin((arm * PI) / 2), -0.265 * cos((arm * PI) / 2))
        hand.rotation.set(0, 0, 0)
      } else {
        a = at(heel, 0, 0, s * 0.099)
        k = mix(h, a, 0.51)
        foot.rotation.set(0, 0, PI / 2)
        w = v(-0.47, 0.039, s * 0.277)
        e = solve(sh, w, v(1, 0.1, s * 0.68))
        hand.rotation.set(0, s * 0.15, 0)
      }
      connect(thigh, h, k)
      connect(shin, k, a)
      foot.position.copy(a)
      connect(upper, sh, e)
      connect(fore, e, w)
      hand.position.copy(w)
    }
    const phase = cycle % 1
    switch (id) {
      case 'march':
        return 'Swing the opposite arm'
      case 'wall':
        return press === 1 ? 'Press gently and breathe' : 'Release the pressure'
      case 'rolls':
        return phase < 0.25 ? 'Circle slowly' : phase < 0.55 ? 'Lift shoulders' : 'Roll and release'
      case 'calf':
        return phase < 0.5 ? 'Lift your heels' : 'Lower slowly'
      case 'pull':
        return phase < 0.5 ? 'Draw elbows to ribs' : 'Reach forward'
      case 'counter':
        return phase < 0.5 ? 'Bend your elbows' : 'Press away'
      case 'bridge':
        return phase < 0.5 ? 'Squeeze and lift' : 'Lower slowly'
      case 'plank':
        return phase < 0.5 ? 'Breathe in' : 'Breathe out'
    }
    if (bird) {
      if (phase < 0.08 || phase > 0.92) return 'Hands and knees'
      if (phase > 0.63) return 'Return slowly'
      return phase < 0.36 ? 'Reach opposite limbs' : 'Hold hips level'
    }
    if (phase < 0.08 || phase > 0.92) return squat ? 'Stand tall' : 'High plank'
    if (phase < 0.48) return squat ? 'Sit your hips back' : 'Lower together'
    return squat ? 'Push through your feet' : 'Press the floor away'
  }
}
