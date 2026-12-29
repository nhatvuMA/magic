// A date field you can type in or pick from. "Not sure yet" is a fine answer too,
// so typing is never blocked; the calendar only fills the field in.
import { goTo as scrollPage } from '../app.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const same = (a, b) => a && b && a.toDateString() === b.toDateString()
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

const longDate = (d) => `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
// In the field, where the year has to stay in sight on every screen.
const shortDate = (d) => `${DAYS[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`

export function calendar(field) {
  const input = field.querySelector('input')
  const toggle = field.querySelector('[data-cal-toggle]')
  const today = day(new Date())
  let view = new Date(today.getFullYear(), today.getMonth(), 1)
  let focus = today
  let picked = null
  let open = false

  const pop = document.createElement('div')
  pop.className = 'cal'
  pop.hidden = true
  pop.setAttribute('role', 'dialog')
  pop.setAttribute('aria-label', 'Choose a date')
  pop.innerHTML = `
    <div class="cal-head">
      <button type="button" class="cal-nav" data-step="-1" aria-label="Previous month"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <p class="cal-title" aria-live="polite"></p>
      <button type="button" class="cal-nav" data-step="1" aria-label="Next month"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
    <table class="cal-grid"><thead><tr>${DAYS.map((d) => `<th scope="col" abbr="${d}">${d.slice(0, 2)}</th>`).join('')}</tr></thead><tbody></tbody></table>`
  field.append(pop)
  const body = pop.querySelector('tbody')
  const title = pop.querySelector('.cal-title')
  const back = pop.querySelector('[data-step="-1"]')
  const on = pop.querySelector('[data-step="1"]')

  function draw() {
    const y = view.getFullYear(), m = view.getMonth()
    title.textContent = `${MONTHS[m]} ${y}`
    const first = y === today.getFullYear() && m === today.getMonth()
    if (first && document.activeElement === back) on.focus({ preventScroll: true })      // a button that switches off must not take the focus with it
    back.disabled = first
    const lead = new Date(y, m, 1).getDay()
    const total = new Date(y, m + 1, 0).getDate()
    let html = '<tr>' + '<td></td>'.repeat(lead)
    for (let n = 1; n <= total; n++) {
      const d = new Date(y, m, n)
      if (n > 1 && d.getDay() === 0) html += '</tr><tr>'
      const cls = [same(d, picked) && 'is-picked', same(d, today) && 'is-today'].filter(Boolean).join(' ')
      html += `<td><button type="button" data-day="${n}" tabindex="${same(d, focus) ? 0 : -1}" ${d < today ? 'disabled' : ''} class="${cls}" aria-label="${longDate(d)}"${same(d, picked) ? ' aria-current="date"' : ''}>${n}</button></td>`
    }
    body.innerHTML = html + '</tr>'
  }

  function show(next, moveFocus) {
    if (next === open) return
    open = next
    pop.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    if (open) {
      // A date typed by hand is where the calendar opens.
      const typed = input.value ? day(new Date(input.value)) : null
      if (typed && typed >= today && typed.getFullYear() < today.getFullYear() + 5) picked = typed
      else if (!input.value) picked = null
      focus = picked || today
      view = new Date(focus.getFullYear(), focus.getMonth(), 1)
      draw()
      if (moveFocus) body.querySelector('[tabindex="0"]')?.focus({ preventScroll: true })
      const over = pop.getBoundingClientRect().bottom + 20 - innerHeight
      if (over > 0) scrollPage(scrollY + over, { duration: 0.6 })
    }
  }

  function goTo(d) {
    if (d < today) d = today
    focus = d
    view = new Date(d.getFullYear(), d.getMonth(), 1)
    draw()
    body.querySelector('[tabindex="0"]')?.focus()      // the page follows if the day is off the screen
  }

  toggle.addEventListener('click', () => show(!open, true))
  pop.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]')
    const cell = e.target.closest('[data-day]')
    if (step) { view = new Date(view.getFullYear(), view.getMonth() + Number(step.dataset.step), 1); focus = view < today ? today : view; draw() }
    if (cell) {
      picked = new Date(view.getFullYear(), view.getMonth(), Number(cell.dataset.day))
      input.value = shortDate(picked)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      show(false)
      toggle.focus({ preventScroll: true })
    }
  })
  pop.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (move && e.target.closest('[data-day]')) { e.preventDefault(); goTo(new Date(focus.getFullYear(), focus.getMonth(), focus.getDate() + move)) }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); goTo(new Date(focus.getFullYear(), focus.getMonth() + (e.key === 'PageUp' ? -1 : 1), focus.getDate())) }
  })
  field.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); show(false); toggle.focus({ preventScroll: true }) } })
  document.addEventListener('pointerdown', (e) => { if (open && !field.contains(e.target)) show(false) })
  field.addEventListener('focusout', (e) => { if (open && e.relatedTarget && !field.contains(e.relatedTarget)) show(false) })
  return { close: () => show(false) }
}
