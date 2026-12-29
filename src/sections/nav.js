// The header. It takes its colour from whatever is underneath, and "Check your date" is on
// every screen from first to last. On the form itself it steps aside: that has its own button.
import { $, $$, goTo, lenis } from '../app.js'

export function nav() {
  const bar = $('.nav')
  const menu = $('#menu')
  const toggle = $('.nav-toggle')
  const zones = $$('[data-nav]')
  const form = $('#book')

  let tone = ''
  function read() {
    const line = bar.offsetHeight / 2
    let next = 'white'
    for (const z of zones) {
      const r = z.getBoundingClientRect()
      if (r.top <= line && r.bottom > line) next = z.dataset.nav
      const under = r.top <= 0
      if (under !== z.hasAttribute('data-under')) z.toggleAttribute('data-under', under)
    }
    if (next !== tone) { tone = next; bar.dataset.tone = next }
    const f = form.getBoundingClientRect()
    bar.classList.toggle('is-booking', f.top < innerHeight * 0.35 && f.bottom > innerHeight * 0.5)
  }
  read()
  addEventListener('scroll', read, { passive: true })
  addEventListener('resize', read)
  addEventListener('tone', read)

  function show(open) {
    menu.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    toggle.textContent = open ? 'Close' : 'Menu'
    bar.classList.toggle('is-open', open)
    $$('main, .foot').forEach((n) => { n.inert = open })
    open ? lenis?.stop() : lenis?.start()
    document.documentElement.style.overflow = open ? 'hidden' : ''
    if (open) $('a', menu).focus({ preventScroll: true })
  }
  toggle.addEventListener('click', () => show(menu.hidden))
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { show(false); toggle.focus() } })
  matchMedia('(min-width: 60rem)').addEventListener('change', (e) => { if (e.matches && !menu.hidden) show(false) })

  // In-page links, with focus moved to where the visitor lands.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]')
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return
    const id = a.getAttribute('href').slice(1)
    const target = id ? document.getElementById(id) : null
    if (!target) return
    e.preventDefault()
    if (!menu.hidden) show(false)
    // The browser's Back button returns them to the exact place they left.
    history.replaceState({ y: scrollY }, '')
    const hash = id === 'top' ? '' : `#${id}`
    if (hash !== location.hash) history.pushState({}, '', location.pathname + location.search + hash)
    const y = target.dataset.land ? target.offsetTop + Number(target.dataset.land) * innerHeight : null
    // Some places have a pace of their own, in seconds for every screen on the way there.
    const pace = Number(target.dataset.pace)
    const far = Math.abs(target.getBoundingClientRect().top) / innerHeight
    goTo(y ?? target, {
      ...(pace && { duration: Math.max(0.8, far * pace), easing: (t) => (t + t * t * (3 - 2 * t)) / 2 }),
      // One frame later, when the chapter it lands on has switched itself on.
      done: () => requestAnimationFrame(() => {
        const into = (target.dataset.into && $(target.dataset.into)) || target.querySelector('[data-focus]') || target
        if (!into.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|TEXTAREA)$/.test(into.tagName)) into.setAttribute('tabindex', '-1')
        // A slow computer may still be setting the chapter up. Try again until it can take the
        // focus, unless the visitor has gone on to something else.
        const from = document.activeElement, start = performance.now()
        const land = () => {
          into.focus({ preventScroll: true })
          if (document.activeElement === into || performance.now() - start > 3000) return
          if (document.activeElement === from || document.activeElement === document.body) requestAnimationFrame(land)
        }
        land()
      }),
    })
  })
  addEventListener('popstate', (e) => {
    const to = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null
    goTo(e.state?.y ?? to ?? 0, { instant: true })
  })
  return { read }
}
