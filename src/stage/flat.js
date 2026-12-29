// Stands in for the 3D deck where WebGL is not available, which is most often a remote desktop
// or a locked-down work laptop. No flying cards, same trick: a flat fan to choose from, and a
// card that can be signed and given back.
import { drawBack, drawFace, QUEEN_OF_DIAMONDS, RATIO } from '../lib/cards.js'

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export class FlatDeck {
  #goal = 0
  #hover = -1

  constructor({ stage, front }) {
    this.stage = stage
    this.front = front
    this.x = front.getContext('2d')
    this.bar = 0
    this.flat = true
    this.chosen = null
    this.pointer = null
    this.mode = 'wait'
    this.listeners = {}
    this.faces = Array.from({ length: 52 }, (_, i) => i).filter((i) => i !== QUEEN_OF_DIAMONDS)
    for (let i = this.faces.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.faces[i], this.faces[j]] = [this.faces[j], this.faces[i]] }
    this.N = this.faces.length
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'flat-card'
    this.canvas.width = 640
    this.canvas.height = Math.round(640 / RATIO)
    this.canvas.hidden = true
    stage.append(this.canvas)
    this.art = document.createElement('canvas')
    this.art.width = 320
    this.art.height = Math.round(320 / RATIO)
    drawBack(this.art.getContext('2d'), this.art.width, this.art.height, { rounded: true })
  }

  // The story, as in deck.js: here the light closes on him and opens on an empty stage.
  get goal() { return this.#goal }
  set goal(v) { if (v !== this.#goal) { this.#goal = v; this.draw() } }
  get hover() { return this.#hover }
  set hover(v) { if (v !== this.#hover) { this.#hover = v; this.draw() } }
  get story() { return this.#goal }
  get here() { return this.#goal < 1 }
  get reach() { return clamp(this.#goal - 2) }
  jump(to = this.#goal) { this.goal = to }

  on(name, fn) { (this.listeners[name] ||= []).push(fn) }
  emit(name, v) { for (const f of this.listeners[name] || []) f(v) }

  resize() {
    const w = (this.w = this.stage.clientWidth), h = (this.h = this.stage.clientHeight)
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.front.width = w * dpr
    this.front.height = Math.max(h, this.front.clientHeight) * dpr
    this.portrait = w / h < 0.8
    // The same fan as the 3D one.
    const p = this.portrait
    const cardW = p ? w * 0.235 : clamp(h * 0.165, 62, 168)
    const R = p ? w * 0.98 : Math.min(w * 0.54, h * 1.12)
    const mid = p ? this.fanAt ?? -h * 0.2 + cardW / RATIO / 2 : -h * 0.325 + cardW / RATIO / 2
    this.fan = { R, span: p ? 0.98 : 1.12, w: cardW * (p ? 1.12 : 1.18), h: (cardW / RATIO) * (p ? 1.12 : 1.18), cy: h / 2 - mid + R, dpr }
    const { top, bottom } = this.room ?? { top: 0, bottom: 0 }
    const hh = this.room ? Math.min(bottom - top, (w * 0.74) / RATIO) : Math.min(h * 0.58, 560)
    this.held = { w: hh * RATIO, h: hh, x: w / 2 - (hh * RATIO) / 2, y: this.room ? (top + bottom - hh) / 2 : h * 0.47 - hh / 2 }
    Object.assign(this.canvas.style, { left: `${this.held.x}px`, top: `${this.held.y}px`, width: `${this.held.w}px`, height: `${this.held.h}px` })
    this.draw()
  }

  draw() {
    const f = this.fan, x = this.x
    if (!f) return
    x.setTransform(f.dpr, 0, 0, f.dpr, 0, 0)
    x.clearRect(0, 0, this.w, this.front.height)
    if (this.mode !== 'scroll') return
    // It opens card by card with the scroll.
    const shown = Math.round(this.reach * this.N)
    for (let i = 0; i < shown; i++) {
      if (i === this.chosen?.slot) continue
      const th = (i / (this.N - 1) - 0.5) * f.span
      const r = f.R + (i === this.#hover ? f.h * 0.2 : 0)
      x.save()
      x.translate(this.w / 2 + Math.sin(th) * r, f.cy - Math.cos(th) * r)
      x.rotate(th)
      x.drawImage(this.art, -f.w / 2, -f.h / 2, f.w, f.h)
      x.restore()
    }
  }

  /** Which card is under this point, in stage pixels, or -1. */
  slotAt(px, py, loose = false) {
    const f = this.fan, x = px - this.w / 2, y = f.cy - py
    const r = Math.hypot(x, y), u = Math.atan2(x, y) / f.span + 0.5
    if (!loose && (Math.abs(r - f.R) > f.h * 0.6 || u < -0.05 || u > 1.05)) return -1
    return clamp(Math.round(u * (this.N - 1)), 0, this.N - 1)
  }

  heldRect() { return this.held }

  filmRect() {
    const ratio = this.portrait ? 9 / 16 : 16 / 9
    const room = this.h - this.bar
    const w = Math.min(this.w, room * ratio)
    return { x: (this.w - w) / 2, y: (room - w / ratio) / 2, w, h: w / ratio }
  }

  setMode(mode) {
    if (this.mode === mode) return
    this.mode = mode
    this.canvas.hidden = mode !== 'held' && mode !== 'bury'
    this.canvas.classList.toggle('is-back', mode === 'bury')
    this.draw()
    this.emit('mode', mode)
    if (mode === 'wall') setTimeout(() => this.mode === 'wall' && this.emit('film'), 60)
    if (mode === 'bury') setTimeout(() => { if (this.mode === 'bury') { this.emit('burst'); this.setMode('done') } }, 2200)
  }

  take(slot) {
    if (this.chosen) return null
    const face = this.faces[slot]
    this.chosen = { slot, face }
    this.paintFace(face)
    this.setMode('held')
    setTimeout(() => this.mode === 'held' && this.emit('ready', face), 250)
    return face
  }

  paintFace(face, ink) {
    const c = this.canvas, x = c.getContext('2d')
    x.clearRect(0, 0, c.width, c.height)
    drawFace(x, face, c.width, c.height, { rounded: true })
    if (ink) x.drawImage(ink, 0, 0, c.width, c.height)
  }

  putBack() {
    if (!this.chosen) return
    const c = this.canvas, x = c.getContext('2d')
    x.clearRect(0, 0, c.width, c.height)
    drawBack(x, c.width, c.height, { rounded: true })
    this.setMode('bury')
  }

  dropHeld() { this.canvas.hidden = true; this.hover = -1 }
  remember(face) { this.chosen = { slot: this.faces.indexOf(face), face } }
  reset() { this.chosen = null; this.dropHeld() }
  swap() { this.reset(); this.setMode('scroll') }
  turnOver() {}
  setFilm() {}
  start() {}
  stop() {}
}
