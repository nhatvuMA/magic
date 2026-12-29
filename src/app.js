// Shared page state: scrolling, motion preference, and small helpers.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)
ScrollTrigger.config({ ignoreMobileResize: true })

export const $ = (s, el = document) => el.querySelector(s)
export const $$ = (s, el = document) => [...el.querySelectorAll(s)]
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const span = (v, a, b) => clamp((v - a) / (b - a))
export const smooth = (t) => t * t * (3 - 2 * t)
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const touch = matchMedia('(hover: none)').matches
export const phone = () => innerWidth / innerHeight < 0.8

export let lenis = null
if (!calm) {
  lenis = new Lenis({ lerp: 0.12, anchors: false, prevent: (el) => !!el.closest?.('[data-lenis-prevent]') })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
}

// What drifts by itself (the cards in the air, the light over the crowd, the threads) keeps time
// with the visitor. A few seconds after their last move it slows down and hangs still, so nobody
// has to read beside something that never stops, and a phone lying on the table can rest too.
let moved = 0
export const drift = { awake: true, pace: 1, time: 0 }
export const stir = () => { moved = performance.now() }
for (const e of ['scroll', 'wheel', 'pointermove', 'pointerdown', 'touchmove', 'keydown']) addEventListener(e, stir, { passive: true })
if (!calm) gsap.ticker.add((_, ms) => {
  const dt = Math.min(ms, 50) / 1000
  drift.awake = performance.now() - moved < 3600
  drift.pace = lerp(drift.pace, drift.awake ? 1 : 0, 1 - Math.exp(-4 * dt))
  if (!drift.awake && drift.pace < 0.02) drift.pace = 0
  drift.time += dt * drift.pace
})

/** Go to a place on the page. Works with and without smooth scrolling. */
export function goTo(target, { duration, easing, offset = 0, instant = false, lock = false, done } = {}) {
  const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY + offset
  if (!lenis || instant) { scrollTo({ top: y, behavior: 'instant' }); lenis?.scrollTo(y, { immediate: true, force: true }); done?.(); return }
  // A long way off: racing through every chapter would flicker blue, black, amber and white.
  // So the page is already nearly there, and only the last stretch glides. Unless it has its own pace.
  const to = clamp(y, 0, document.documentElement.scrollHeight - innerHeight)
  if (!duration && Math.abs(to - scrollY) > innerHeight * 3) {
    const near = to - Math.sign(to - scrollY) * innerHeight * 0.7
    scrollTo({ top: near, behavior: 'instant' })
    lenis.scrollTo(near, { immediate: true, force: true })
  }
  const far = Math.abs(to - scrollY) / innerHeight
  lenis.scrollTo(to, { duration: duration ?? clamp(0.7 + far * 0.3, 0.8, 1.6), ...(easing && { easing }), lock, force: true, onComplete: done })
}

/** Stops a scroll that is under way, right where it is. */
export function hold() { lenis?.reset() }

/** Runs fn once, when the element is about to come into view. */
export function near(el, fn, margin = '120% 0px') {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn() } }, { rootMargin: margin })
  io.observe(el)
}

/** Calls fn(true|false) as the element enters and leaves the screen. */
export function onScreen(el, fn, margin = '0px') {
  new IntersectionObserver((es) => fn(es[es.length - 1].isIntersecting), { rootMargin: margin }).observe(el)
}

export function say(text) {
  const live = $('#live')
  if (!live) return
  live.textContent = ''
  requestAnimationFrame(() => { live.textContent = text })
}

export { gsap, ScrollTrigger }
