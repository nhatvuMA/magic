// The opening. Three threads draw his mark, pull together into one point of light,
// and the light opens on him. Under two seconds, and it doubles as loading time.
import { $, $$, calm, gsap } from '../app.js'

export function opening(ready, onOpen) {
  const root = document.documentElement
  const box = $('.opening')
  const stage = $('.stage')
  const done = () => { root.classList.remove('is-opening'); box.remove() }

  // Straight to the page: reduced motion, a deep link, a reload further down, or a page that is already on show.
  if (calm || scrollY > 40 || location.hash.length > 1 || !root.classList.contains('is-opening')) {
    return ready.then(() => { done(); onOpen(true) })
  }

  const dot = $('.dot', box)
  const threads = $$('mask path', box)
  const disc = $('.disc').getBoundingClientRect()
  const cx = disc.left + disc.width / 2, cy = disc.top + disc.height / 2
  gsap.set(box, { '--x': `${cx}px`, '--y': `${cy + scrollY}px` })
  gsap.set(stage, { clipPath: `circle(0px at ${cx}px ${cy}px)` })

  // The threads draw themselves from the first moment, long before this script is here (nav.css).
  const drawn = Promise.all(threads.flatMap((t) => t.getAnimations?.() ?? []).map((m) => m.finished.catch(() => {})))

  return Promise.all([drawn, Promise.race([ready, new Promise((r) => setTimeout(r, 2600))])]).then(() => {
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20
    const iris = { r: 5 }
    return gsap.timeline({ onComplete: () => { stage.style.clipPath = ''; done() } })
      .to(threads, { strokeDashoffset: -1, duration: 0.42, ease: 'power3.in', stagger: 0.03 })
      .fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.24, ease: 'back.out(3)' }, 0.3)
      .add(() => { box.classList.add('is-through'); onOpen(false) }, 0.6)
      .to(iris, { r: far, duration: 1.15, ease: 'expo.inOut', onUpdate: () => { stage.style.clipPath = `circle(${iris.r}px at ${cx}px ${cy}px)` } }, 0.46)
      .to(dot, { autoAlpha: 0, duration: 0.1 }, 0.86)
  })
}
