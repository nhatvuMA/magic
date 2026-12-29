// Turning a phone or resizing a window changes every height on the page.
// Whoever was choosing a card is still choosing a card afterwards.
import { $, $$, goTo, gsap, handheld, lenis } from '../app.js'

export function keepPlace() {
  const chapters = $$('main > section, footer')
  let at = null           // the chapter on screen and how far through it we are
  let moved = true
  let frame = 0
  let until = 0           // while the new size settles, the page is held in place:
  let frames = 0          // for half a second, and on a slow phone for as many frames as that takes elsewhere
  // (On a phone innerWidth also changes while two fingers zoom in.)
  const across = () => handheld ? document.documentElement.clientWidth : innerWidth
  let width = across(), height = innerHeight

  // Chapters with a stage that stays put are measured in screens, the others by the line people read along.
  function ruler(el) {
    const r = el.getBoundingClientRect()
    const stage = $(':scope > .stage, :scope > .touch-stage, :scope > .fin-stage', el)
    const long = stage && r.height - stage.clientHeight
    if (long > 50) return { from: r.top, unit: el.matches('.fin') ? long : stage.clientHeight, line: 0 }
    return { from: r.top, unit: r.height, line: innerHeight * 0.4 }
  }
  function note() {
    moved = false
    const el = chapters.find((c) => c.getBoundingClientRect().bottom > innerHeight * 0.4)
    if (!el) return
    const { from, unit, line } = ruler(el)
    at = { el, p: (line - from) / unit }
  }
  function back() {
    if (!at) return
    const { from, unit, line } = ruler(at.el)
    const off = from + at.p * unit - line
    if (Math.abs(off) > 2) goTo(scrollY + off, { instant: true })
  }

  addEventListener('scroll', () => { moved = true }, { passive: true })
  /** Has the shape changed? Then back to the same place, before anything is measured or drawn in the new one. */
  function settle() {
    // A phone changes its height all the time, for the address bar and the keyboard. That is not this.
    if (across() !== width || (!handheld && innerHeight !== height)) {
      width = across(); height = innerHeight
      until = performance.now() + 500
      frames = 24
      lenis?.resize()
    }
    if (performance.now() >= until && frames <= 0) return false
    frames--
    back()
    return true
  }
  addEventListener('resize', settle)
  for (const e of ['touchstart', 'pointerdown', 'wheel', 'keydown']) addEventListener(e, () => { until = frames = 0 }, { passive: true })
  // First in line on every frame, so nothing on the page ever sees the wrong place.
  gsap.ticker.add(() => { if (!settle() && moved && ++frame % 10 === 0) note() }, false, true)
  return settle
}
