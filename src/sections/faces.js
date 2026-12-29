// The visitor runs the follow spot. Until they do, it finds the faces by itself.
import { $, calm, clamp, drift, gsap, lerp, onScreen, smooth, span, touch } from '../app.js'

// Where the faces are, as fractions of the photograph.
const FACES = [[0.227, 0.405], [0.647, 0.275], [0.975, 0.365], [0.425, 0.2]]
const RATIO = 1600 / 1066

export function faces() {
  const root = $('.faces')
  const pic = $('.faces-pic', root)
  const lit = $('.faces-lit', root)
  const both = [...pic.children]
  let W, H, w, h, room
  const at = { x: 0, y: 0, r: 0, pan: 0 }
  const mouse = { x: 0, y: 0, on: false }

  function layout() {
    W = root.clientWidth; H = root.clientHeight
    w = Math.max(W, H * RATIO); h = w / RATIO
    room = W - w                      // how far the picture can slide sideways
    both.forEach((el) => Object.assign(el.style, { width: `${w}px`, height: `${h}px`, top: `${Math.min(0, (H - h) * 0.35)}px` }))
    at.r = Math.min(W * 0.34, H * 0.25)
    if (calm) { at.x = FACES[1][0] * w + room * 0.75; at.y = FACES[1][1] * h; at.pan = room * 0.75; paint() }
  }
  const top = () => Math.min(0, (H - h) * 0.35)

  function paint() {
    for (const el of both) el.style.transform = `translate3d(${at.pan.toFixed(1)}px, 0, 0)`
    lit.style.clipPath = `circle(${at.r.toFixed(1)}px at ${(at.x - at.pan).toFixed(1)}px ${(at.y - top()).toFixed(1)}px)`
  }

  if (!touch) {
    root.addEventListener('pointermove', (e) => { const b = root.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.on = true })
    root.addEventListener('pointerleave', () => { mouse.on = false })
  }

  let seen = false, time = 0
  onScreen(root, (on) => { seen = on })
  if (!calm) gsap.ticker.add((_, ms) => {
    if (!seen || !W) return
    // It goes from face to face while the visitor is on the move, and rests on one when they do.
    if (drift.awake || (time / 2.1) % 1 < 0.4) time += Math.min(ms, 50) / 1000
    // On a phone the scroll moves the light from face to face and the picture slides along.
    const pass = span(-root.getBoundingClientRect().top / H, -0.55, 0.5)
    const steps = room < -40 ? 2 : 0
    const f = steps ? pass * steps : (time / 2.1) % 3
    const i = Math.floor(f), k = smooth(span(f - i, steps ? 0.3 : 0, steps ? 0.7 : 0.32))
    const n = steps ? [0, 1, 2] : [i, (i + 1) % 3]
    const a = FACES[steps ? n[Math.min(2, i)] : (i + 2) % 3], b = FACES[steps ? n[Math.min(2, i + 1)] : i]
    let fx = lerp(a[0], b[0], k), fy = lerp(a[1], b[1], k)
    const pan = clamp(W / 2 - fx * w, room, 0)
    let tx = fx * w + pan, ty = fy * h + top()
    if (mouse.on) {
      tx = mouse.x; ty = mouse.y
      // The light likes faces: it leans towards the nearest one.
      for (const [u, v] of FACES) {
        const x = u * w + pan, y = v * h + top(), d = Math.hypot(x - mouse.x, y - mouse.y) / at.r
        const pull = 0.62 * Math.exp(-d * d * 1.1)
        tx = lerp(tx, x, pull); ty = lerp(ty, y, pull)
      }
    }
    ty = Math.min(ty, H * 0.6)
    at.pan = lerp(at.pan, pan, 0.14)
    at.x = lerp(at.x, tx, mouse.on ? 0.16 : 0.14); at.y = lerp(at.y, ty, mouse.on ? 0.16 : 0.14)
    paint()
  })
  return { layout }
}
