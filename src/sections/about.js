// Four photographs in a ribbon spread. Point at one, or tap it, and the others make room.
// On the way out the card from the year of Connections turns over and grows until its red back
// is the room the next chapter happens in.
import { $, $$, calm, gsap, handheld, lerp, onScreen, smooth, span } from '../app.js'

export function about() {
  const root = $('.about')
  const ribbon = $('.ribbon', root)
  const leaves = $$('.leaf', ribbon)
  const open = (leaf) => leaves.forEach((l) => l.setAttribute('aria-expanded', String(l === leaf)))
  leaves.forEach((leaf) => {
    leaf.addEventListener('click', () => open(leaf))
    leaf.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(leaf) })
  })
  if (calm) return
  gsap.set(leaves, { zIndex: (i) => i })
  const column = () => getComputedStyle(ribbon).flexDirection === 'column'
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return
    io.disconnect()
    const down = column()
    const first = leaves[0]
    const from = leaves.map((l) => (down ? first.offsetTop - l.offsetTop : first.offsetLeft - l.offsetLeft))
    gsap.from(leaves, { [down ? 'y' : 'x']: (i) => from[i], duration: 1.15, ease: 'expo.out', clearProps: 'transform' })
  }, { threshold: 0.3 })
  io.observe(ribbon)

  // ---------- into the red ----------
  // On a phone or a tablet a finger moves the page before any script hears about it, so a card that
  // has to follow a place on the page would lag behind and tremble. There the next chapter just comes.
  if (handheld) return
  const room = $('.room', root)
  const leaf = $('[data-room]', ribbon)
  const next = $('.conn')
  const bar = $('.nav')
  let shown = false
  let seen = false
  onScreen(root, (on) => { seen = on; if (!on) hide() }, '0px 0px 60% 0px')
  function hide() {
    if (!shown) return
    shown = false
    room.style.visibility = ''
    leaf.style.transform = ''
  }
  gsap.ticker.add(() => {
    if (!seen) return
    const vw = document.documentElement.clientWidth, vh = innerHeight
    const top = next.getBoundingClientRect().top
    const box = ribbon.getBoundingClientRect(), at = box.top + leaf.offsetTop - ribbon.offsetTop
    // Not while the row stands in the middle and is being read: it starts just before the header.
    const p = span(top, Math.max(vh * 1.3, top - at + bar.offsetHeight + vh * 0.07), vh * 1.02)
    if (p <= 0 || top <= 1) { hide(); return }
    shown = true
    // It turns over first: narrow to nothing, then wide again with its back to us.
    const down = column()
    const a = smooth(span(p, 0, 0.13)), b = smooth(span(p, 0.13, 0.27))
    const edgeOn = a > 0.92      // as thin as its own frame: from here on we see the back
    leaf.style.transform = `scale${down ? 'Y' : 'X'}(${edgeOn ? 0 : (1 - a).toFixed(4)})`
    room.style.visibility = edgeOn ? 'visible' : ''
    const r = { l: 0, t: 0, w: leaf.offsetWidth, h: leaf.offsetHeight }
    r.l = box.left + leaf.offsetLeft - ribbon.offsetLeft
    r.t = at
    // Then it comes towards us. The frame ends outside the window, so only red is left.
    const g = Math.pow(span(p, 0.24, 1), 2.3)
    const edge = lerp(7, 26, g), out = edge + 14
    const w = lerp(r.w * (down ? 1 : b), vw + out * 2, g), h = lerp(r.h * (down ? b : 1), vh + out * 2, g)
    const cx = lerp(r.l + r.w / 2, vw / 2, g), cy = lerp(r.t + r.h / 2, vh / 2, g)
    Object.assign(room.style, { width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px`, transform: `translate(${(cx - w / 2).toFixed(1)}px, ${(cy - h / 2).toFixed(1)}px)`, borderWidth: `${edge.toFixed(1)}px` })
    room.style.setProperty('--ring', `${lerp(Math.min(r.w, r.h) * 0.085, vh * 0.16, g).toFixed(2)}px`)
    room.style.setProperty('--fade', (1 - smooth(span(p, 0.36, 0.78))).toFixed(3))
  })
}
