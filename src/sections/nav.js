// The header. It takes its colour from whatever is underneath, and "Check your date" is on
// every screen from first to last. On the form itself it steps aside: that has its own button.
import { $, $$, goTo, lenis, span } from '../app.js'

export function nav() {
  const bar = $('.nav')
  const menu = $('#menu')
  const toggle = $('.nav-toggle')
  const zones = $$('[data-nav]')
  const form = $('#book')
  const words = $$('[data-fade]')

  let tone = '', ends = ''
  function read() {
    const line = bar.offsetHeight / 2
    let next = 'white', own = ''
    for (const z of zones) {
      const r = z.getBoundingClientRect()
      if (r.top <= line && r.bottom > line) { next = z.dataset.nav; own = z.dataset.ends }
      const under = r.top <= 0
      if (under !== z.hasAttribute('data-under')) z.toggleAttribute('data-under', under)
    }
    if (next !== tone) { tone = next; bar.dataset.tone = next }
    own ||= next
    if (own !== ends) { ends = own; bar.dataset.ends = own }
    // Chapters with a picture have no strip of colour up here. Their big words fade before they reach the links.
    for (const w of words) w.style.opacity = +span(w.getBoundingClientRect().top, line, line + innerHeight * 0.12).toFixed(3)
    const f = form.getBoundingClientRect()
    bar.classList.toggle('is-booking', f.top < innerHeight * 0.35 && f.bottom > innerHeight * 0.5)
  }
  // How far the links have to go when the button is not there.
  const measure = () => bar.style.setProperty('--book', `${$('.nav-book', bar).offsetWidth}px`)
  measure()
  document.fonts.ready.then(measure)
  read()
  addEventListener('scroll', read, { passive: true })
  addEventListener('resize', () => { measure(); read() })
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
    goTo(target, {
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
