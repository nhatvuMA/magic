// The one text effect on the page: a line opens from narrow letters to wide ones, the way
// a deck is spread across a table. Lines are split at their final width, so nothing re-wraps.
import { $$, calm, gsap } from '../app.js'
import { SplitText } from 'gsap/SplitText'

gsap.registerPlugin(SplitText)

export function spreads() {
  if (calm) return
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue
      io.unobserve(e.target)
      const el = e.target
      const to = getComputedStyle(el).fontStretch
      const split = SplitText.create(el, { type: 'lines', aria: 'auto' })
      gsap.set(split.lines, { whiteSpace: 'nowrap' })
      el.style.visibility = 'visible'
      gsap.fromTo(split.lines, { fontStretch: '50%', letterSpacing: '-0.06em' }, {
        fontStretch: to, letterSpacing: '-0.012em', duration: 0.95, ease: 'expo.out', stagger: 0.07,
        // The words may have changed meanwhile. Then the new ones stay.
        onComplete: () => (el.contains(split.lines[0]) ? split.revert() : el.removeAttribute('aria-label')),
      })
    }
  }, { threshold: 0.3 })
  document.fonts.ready.then(() => $$('.head, .never, .foot-bye').forEach((el) => io.observe(el)))
}
