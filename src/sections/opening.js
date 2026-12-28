// The opening. Three threads draw his mark, pull together into one point of light,
// and the light opens on him. Under two seconds, and it doubles as loading time.
import { $, calm, gsap } from '../app.js'
import { MARK_H, MARK_PATH, MARK_THREADS, MARK_W } from '../lib/mark.js'

export function opening(ready, onOpen) {
  const root = document.documentElement
  const box = $('.opening')
  const stage = $('.stage')
  const done = () => { root.classList.remove('is-opening'); box.remove() }

  // Straight to the page: reduced motion, a deep link, a reload further down, or a page that is already on show.
  if (calm || scrollY > 40 || location.hash.length > 1 || !root.classList.contains('is-opening')) {
    return ready.then(() => { done(); onOpen(true) })
  }

  box.innerHTML = `
    <svg viewBox="0 0 ${MARK_W} ${MARK_H}" aria-hidden="true">
      <defs><mask id="draw" maskUnits="userSpaceOnUse" x="-40" y="-40" width="${MARK_W + 80}" height="${MARK_H + 80}">
        ${MARK_THREADS.map((d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="70" stroke-linejoin="miter" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('')}
      </mask></defs>
      <path d="${MARK_PATH}" fill="#fff" fill-rule="evenodd" mask="url(#draw)"/>
    </svg><i class="dot"></i>`
  const svg = $('svg', box)
  const dot = $('.dot', box)
  const threads = svg.querySelectorAll('mask path')
  const disc = $('.disc').getBoundingClientRect()
  const cx = disc.left + disc.width / 2, cy = disc.top + disc.height / 2
  gsap.set(box, { '--x': `${cx}px`, '--y': `${cy}px` })
  gsap.set(stage, { clipPath: `circle(0px at ${cx}px ${cy}px)` })

  const drawn = gsap.timeline()
    .to(threads, { strokeDashoffset: 0, duration: 0.85, ease: 'power3.inOut', stagger: 0.09 })
    .then()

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
