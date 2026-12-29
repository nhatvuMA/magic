// Pictures on this page are cards: they arrive face down and turn over once.
import { $$, calm } from '../app.js'
import { drawBack } from './cards.js'

export function turns() {
  const all = $$('.turn')
  // One that was turned face down on purpose stays down.
  const show = (el) => { if (!('down' in el.dataset)) el.classList.add('is-up') }
  if (calm) { all.forEach(show); return }
  const c = document.createElement('canvas')
  c.width = 900; c.height = 600
  const x = c.getContext('2d')
  drawBack(x, c.width, c.height, { rounded: false, frame: false })      // the picture is cut to size, so the frame is a real border
  c.toBlob((b) => { if (b) document.documentElement.style.setProperty('--back', `url(${URL.createObjectURL(b)})`) }, 'image/webp', 0.9)
  const io = new IntersectionObserver((es) => {
    es.filter((e) => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); setTimeout(() => show(e.target), 120 + i * 140) })
  }, { threshold: 0.45 })
  all.forEach((el) => io.observe(el))
}
