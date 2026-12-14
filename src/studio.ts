import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mannequin } from './model'
import type { Demo } from './plan'

export function studio(
  host: HTMLDivElement,
  id: Demo,
  options: { rate: number; playing: boolean; reverse?: boolean; hold?: number; highlight?: boolean },
  cue: HTMLSpanElement,
) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.02, 18)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  host.append(renderer.domElement)
  const orbit = new OrbitControls(camera, renderer.domElement)
  orbit.minZoom = 0.7
  orbit.maxZoom = 2.6
  orbit.enablePan = false
  orbit.rotateSpeed = 0.62
  orbit.maxPolarAngle = 1.56
  orbit.minPolarAngle = 0.18
  const squat = ['squat', 'calf', 'march', 'rolls', 'wall'].includes(id)
  const incline = id === 'counter'
  const center = new T.Vector3(
    id === 'bird' ? 0.14 : id === 'bridge' ? -0.09 : id === 'pull' ? -0.05 : 0,
    squat ? 0.96 : incline ? 0.83 : id === 'pull' ? 0.23 : 0.39,
    0,
  )
  function reset() {
    camera.position
      .copy(center)
      .add(
        new T.Vector3(
          id === 'wall' ? -8 : squat ? -3.4 : id === 'push' ? -1.9 : -1,
          id === 'pull' ? 6 : squat ? 0.85 : 1.12,
          4,
        ),
      )
    orbit.target.copy(center)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    orbit.update()
  }
  reset()
  let dirty = true
  orbit.addEventListener('change', () => {
    dirty = true
  })
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    const aspect = w / h
    const half = Math.max(
      squat ? 1.18 : incline ? 1.03 : id === 'pull' ? 0.82 : 0.645,
      (squat ? 0.83 : ['push', 'plank', 'bridge'].includes(id) ? 1.08 : 1.32) / aspect,
    )
    Object.assign(camera, { top: half, bottom: -half, right: half * aspect, left: -half * aspect })
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    dirty = true
  })
  resize.observe(host)
  const hemi = new T.HemisphereLight(0xe6ecff, 0x909482, 1.1)
  scene.add(hemi)
  function lamp(color: number, intensity: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = lamp(0xffffff, 2.5, -2, 5, 2)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.008
  key.shadow.radius = 4
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, bottom: -1.7, top: 1.7 })
  key.shadow.camera.updateProjectionMatrix()
  lamp(0xc2ff43, 3.3, 1, 2, -3)
  lamp(0xd6e0ff, 1.35, -1, 1, -3)
  const shadow = new T.Mesh(new T.PlaneGeometry(10, 10), new T.ShadowMaterial({ opacity: 0.48 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.receiveShadow = true
  scene.add(shadow)
  const grid = new T.GridHelper(3.6, 18, 0x869269, 0x96a187)
  grid.material.transparent = true
  grid.material.opacity = 0.13
  scene.add(grid)
  const pose = mannequin(scene, id)
  let time = id === 'bird' ? 1.55 : id === 'march' ? 0.32 : 1.05,
    previous = 0
  let highlight = options.highlight
  renderer.setAnimationLoop((now) => {
    if (highlight !== options.highlight) {
      highlight = options.highlight
      dirty = true
    }
    if (options.playing) time += Math.min(0.075, (now - previous) / 1000) * options.rate
    previous = now
    if (!options.playing && !dirty) return
    dirty = false
    const text = pose(time, options.reverse, options.hold, highlight)
    if (cue.textContent !== text) cue.textContent = text
    renderer.render(scene, camera)
  })
  return {
    reset,
    dispose() {
      renderer.setAnimationLoop(null)
      resize.disconnect()
      orbit.dispose()
      scene.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.LineSegments) {
          m.geometry.dispose()
          m.material.dispose()
        }
      })
      scene.clear()
      key.shadow.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
