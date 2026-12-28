// A blue marker. Fast strokes get thinner, slow ones pool a little, like the pen in his film.
// Every stroke has a hairline of white around it, so it still shows on a black pip.

export class Ink {
  constructor(canvas, { color = '#2b06b8', size = 0.016, onStart, onEnd } = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.color = color
    this.size = size
    this.onStart = onStart
    this.onEnd = onEnd
    this.length = 0
    this.id = null
    this.off = []
    const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); this.off.push(() => el.removeEventListener(type, fn, opt)) }
    on(canvas, 'pointerdown', (e) => this.down(e))
    on(canvas, 'pointermove', (e) => this.move(e))
    on(canvas, 'pointerup', (e) => this.up(e))
    on(canvas, 'pointercancel', (e) => this.up(e))
    // While the pen is down the page must stay still.
    on(canvas, 'touchmove', (e) => { if (this.id != null) e.preventDefault() }, { passive: false })
  }

  get hair() { return this.canvas.width * 0.0045 }
  get empty() { return this.length < 0.12 }

  point(e) {
    const r = this.canvas.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * this.canvas.width, y: ((e.clientY - r.top) / r.height) * this.canvas.height, t: e.timeStamp }
  }

  down(e) {
    if (this.id != null || (e.pointerType === 'mouse' && e.button !== 0)) return
    this.id = e.pointerId
    try { this.canvas.setPointerCapture(e.pointerId) } catch { /* synthetic events */ }
    const p = this.point(e)
    this.last = p
    this.mid = p
    this.width = this.canvas.width * this.size
    this.dot(p, this.width * 0.55)
    if (!this.length) this.onStart?.()
    this.length += 0.004
  }

  move(e) {
    if (e.pointerId !== this.id) return
    const list = e.getCoalescedEvents?.() ?? []
    for (const ev of list.length ? list : [e]) this.stroke(this.point(ev))
  }

  stroke(p) {
    const { ctx, last, mid } = this
    const d = Math.hypot(p.x - last.x, p.y - last.y)
    if (d < 0.8) return
    const base = this.canvas.width * this.size
    const speed = d / Math.max(1, p.t - last.t) / this.canvas.width
    const want = base * (1.18 - Math.min(0.62, speed * 190))
    this.width += (want - this.width) * 0.32
    const next = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 }
    ctx.strokeStyle = this.color
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.lineWidth = this.width
    ctx.beginPath()
    ctx.moveTo(mid.x, mid.y)
    ctx.quadraticCurveTo(last.x, last.y, next.x, next.y)
    ctx.stroke()
    this.behind(() => { ctx.lineWidth = this.width + this.hair * 2; ctx.stroke() })
    this.mid = next
    this.last = p
    this.length += d / this.canvas.width
  }

  up(e) {
    if (e.pointerId !== this.id) return
    this.id = null
    this.onEnd?.(this)
  }

  dot(p, r) {
    this.ctx.fillStyle = this.color
    this.ctx.beginPath()
    this.ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    this.ctx.fill()
    this.behind(() => { this.ctx.beginPath(); this.ctx.arc(p.x, p.y, r + this.hair, 0, Math.PI * 2); this.ctx.fill() })
  }

  /** Paint in white, underneath all the ink that is already there. */
  behind(paint) {
    const x = this.ctx
    x.save()
    x.globalCompositeOperation = 'destination-over'
    x.strokeStyle = x.fillStyle = '#fff'
    paint()
    x.restore()
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.length = 0
    this.id = null
  }

  toData() { return this.empty ? null : this.canvas.toDataURL('image/png') }

  destroy() { this.off.forEach((f) => f()); this.off = [] }
}
