// Shared page state: scrolling, motion preference, and small helpers.
import gsap from 'gsap'
import Lenis from 'lenis'

export const $ = (s, el = document) => el.querySelector(s)
export const $$ = (s, el = document) => [...el.querySelectorAll(s)]
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const span = (v, a, b) => clamp((v - a) / (b - a))
export const smooth = (t) => t * t * (3 - 2 * t)
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const touch = matchMedia('(hover: none)').matches
// Held in the hand: a phone or a tablet, also one with a keyboard and a trackpad. It gets lighter
// pictures, because it draws them with a fraction of the power. (An iPad says it is a Mac, but no
// Mac can be touched.)
export const handheld = touch || (navigator.maxTouchPoints > 1 && /^(Mac|iP)/.test(navigator.platform))
export const phone = () => innerWidth / innerHeight < 0.8

// A mouse wheel moves in steps, and Lenis makes one movement of them. A finger is left to the browser:
// it follows best when no script asks to hear about every touch first. That question alone holds up
// each swipe until the page has finished whatever it was drawing. The same goes for a tablet's trackpad.
const wheelOnly = (what) => (type, fn, options) => { if (type === 'wheel' && !handheld) window[what](type, fn, options) }
const eventsTarget = { addEventListener: wheelOnly('addEventListener'), removeEventListener: wheelOnly('removeEventListener') }

export let lenis = null
if (!calm) {
  lenis = new Lenis({ lerp: 0.12, anchors: false, eventsTarget, prevent: (el) => !!el.closest?.('[data-lenis-prevent]') })
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  // Whoever puts a finger on the page while it glides somewhere has it back at once.
  addEventListener('touchstart', () => { if (lenis.isScrolling === 'smooth' && !lenis.isLocked) lenis.reset() }, { passive: true })
}

// How many fingers are on the glass right now. The page never moves by itself under a hand.
export let fingers = 0
for (const e of ['touchstart', 'touchend', 'touchcancel']) addEventListener(e, (t) => { fingers = t.touches.length }, { passive: true, capture: true })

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

export { gsap }
