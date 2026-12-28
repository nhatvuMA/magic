// Clients set like a printed theatre bill: every line stretched to the full measure by the
// width of its letters. Lines open as they arrive, and part under the pointer.
import { $, $$, calm, gsap, lerp, phone, touch } from '../app.js'
import { Line } from '../lib/fit.js'

export function bill() {
  const box = $('.bill-lines')
  const rows = $$('[data-line]', box).map((el) => {
    const text = el.textContent
    el.textContent = ''
    const letters = [...text].map((ch) => { const s = document.createElement('span'); s.textContent = ch; el.append(s); return s })
    return { el, letters, share: Number(el.dataset.line), hangs: /[gjpqy]/.test(text), offs: letters.map(() => 0), open: calm ? 1 : 0 }
  })

  let w = 0
  const draw = (r) => r.line.set(lerp(r.min, w, r.open), r.size, r.offs)
  function layout() {
    w = box.clientWidth
    const k = phone() ? 1.42 : 1
    for (const r of rows) {
      r.line ? r.line.measure() : (r.line = new Line(r.letters))
      r.size = r.line.size(w, w * r.share * k)
      r.min = Math.min(w, r.line.total(50) * r.size)
      r.el.style.fontSize = `${r.size}px`
      r.el.style.height = `${r.size * (r.hangs ? 1.02 : 0.87)}px`
      draw(r)
    }
  }

  if (!calm) {
    const io = new IntersectionObserver((es) => {
      es.filter((e) => e.isIntersecting).forEach((e, i) => {
        io.unobserve(e.target)
        const r = rows.find((q) => q.el === e.target)
        gsap.to(r, { open: 1, duration: 1.15, delay: i * 0.06, ease: 'expo.out', onUpdate: () => draw(r) })
      })
    }, { rootMargin: '0px 0px -8% 0px' })
    rows.forEach((r) => io.observe(r.el))
  }

  // Letters near the pointer open and their neighbours give way.
  if (!touch && !calm) {
    let px = 0, py = 0, over = false, live = false
    box.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; over = true; live = true })
    box.addEventListener('pointerleave', () => { over = false })
    gsap.ticker.add(() => {
      if (!live) return
      live = over
      const left = box.getBoundingClientRect().left
      for (const r of rows) {
        if (r.open < 1) continue
        const b = r.el.getBoundingClientRect()
        const near = over ? Math.max(0, 1 - Math.abs(py - (b.top + b.height / 2)) / (b.height * 0.75 + 20)) : 0
        let moved = false
        const cell = w / r.letters.length
        for (let i = 0; i < r.offs.length; i++) {
          const d = (px - left - cell * (i + 0.5)) / Math.max(cell, 60)
          const want = near ? near * (58 * Math.exp(-d * d * 0.55) - 10) : 0
          const next = lerp(r.offs[i], want, 0.14)
          if (Math.abs(next - r.offs[i]) > 0.06) moved = true
          r.offs[i] = Math.abs(next) < 0.05 ? 0 : next
        }
        if (moved) { draw(r); live = true }
      }
    })
  }
  return { layout }
}
