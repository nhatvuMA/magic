// The one text effect on the page: a line opens from narrow letters to wide ones, the way
// a deck is spread across a table. Lines are split at their final width, so nothing re-wraps.
import { $$, calm, gsap, handheld } from '../app.js'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(SplitText)

// New letters for every frame are too much for a phone or a tablet that is scrolling at the same
// time. There the finished line is stretched, which the browser does without holding anything up.
const stretch = (lines) => Promise.allSettled(lines.map((line, i) => {
  line.style.transformOrigin = '0 50%'
  return line.animate({ transform: ['scaleX(0.5)', 'none'] }, { duration: 900, delay: i * 70, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' }).finished
}))

export function spreads() {
  if (calm) return
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue
      io.unobserve(e.target)
      const el = e.target
      const { fontStretch: to, letterSpacing: gap } = getComputedStyle(el)
      const split = SplitText.create(el, { type: 'lines', aria: 'auto' })
      gsap.set(split.lines, { whiteSpace: 'nowrap' })
      // The words may have changed meanwhile. Then the new ones stay.
      const done = () => (el.contains(split.lines[0]) ? split.revert() : el.removeAttribute('aria-label'))
      if (handheld) { stretch(split.lines).then(done); continue }
      gsap.fromTo(split.lines, { fontStretch: '50%', letterSpacing: '-0.06em' }, {
        fontStretch: to, letterSpacing: gap, duration: 0.95, ease: 'expo.out', stagger: 0.07,
        onComplete: done,
      })
    }
  }, { threshold: 0.3 })
  document.fonts.ready.then(() => $$('.head, .never, .foot-bye').forEach((el) => io.observe(el)))
}
