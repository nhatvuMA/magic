// The booking form. The visitor's card lies beside it while they fill it in.
import { $, $$, goTo, say } from '../app.js'
import { drawFace } from '../lib/cards.js'
import { inkImage, trick } from '../lib/trick.js'
import { calendar } from '../lib/calendar.js'
import { past } from '../lib/past.js'
import { copyText, EMAIL, PHONE, posts, send } from '../lib/send.js'
import { asked } from '../lib/asked.js'

// What a choice is called in the message, where nobody sees the buttons.
const LIKES = { Both: 'Stage show and close-up', 'Not sure yet': 'Not sure yet. What do you suggest?' }

export function book() {
  const root = $('.book')
  const form = $('.form', root)
  form.noValidate = true
  const box = $('.book-card', root)
  const canvas = $('canvas', box)
  const note = $('.small', box)
  const after = $('.after', form)

  // ---------- their card ----------
  async function card() {
    // Not before the reveal: until then nobody has found it.
    box.hidden = !trick.solved
    if (!trick.solved) return
    const x = canvas.getContext('2d')
    const ink = await inkImage()
    if (!trick.solved) return
    x.clearRect(0, 0, canvas.width, canvas.height)
    drawFace(x, trick.face, canvas.width, canvas.height)
    if (ink) x.drawImage(ink, 0, 0, canvas.width, canvas.height)
    canvas.setAttribute('aria-label', `Your card, ${trick.card.spoken}${trick.signed ? ', signed' : ''}`)
    const name = trick.card.spoken
    note.textContent = `Your message will end with “P.S. My card was ${name}.”`
    $('[data-owed]', after)?.remove()
  }
  card()
  trick.on(card)

  // ---------- arriving from "Ask about the show" ----------
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-format]')
    if (!a) return
    const radio = $$('input[name="format"]', form).find((r) => r.value === a.dataset.format)
    if (radio) radio.checked = true
  })

  calendar($('.date', form))

  // ---------- checking ----------
  const rules = {
    date: (v) => (!v ? 'Give me a date, even a rough one. “Not sure yet” is fine.' : past(v) ? 'That date has passed. Is the year right?' : ''),
    name: (v) => (v ? '' : 'What should I call you?'),
    email: (v) => (!v ? 'I need an email to reply to.' : /^\S+@\S+\.\S+$/.test(v) ? '' : 'That email doesn’t look complete.'),
  }
  function check(name) {
    const input = form.elements[name]
    const text = rules[name](input.value.trim())
    $(`#e-${name}`, form).textContent = text
    text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid')
    return !text
  }
  for (const name of Object.keys(rules)) {
    form.elements[name].addEventListener('input', () => { if (form.elements[name].hasAttribute('aria-invalid')) check(name) })
    form.elements[name].addEventListener('blur', () => { if (name === 'email' && form.elements[name].value.trim()) check(name) })
  }

  // ---------- sending ----------
  const button = $('button[type="submit"]', form)
  const again = () => { form.classList.remove('is-done'); after.hidden = true; note.hidden = false; button.focus({ preventScroll: true }) }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const bad = Object.keys(rules).filter((n) => !check(n))
    if (bad.length) { form.elements[bad[0]].focus(); return }
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, String(x).trim()]))
    const about = asked(v)
    const lines = [
      about.hello, ' ',
      v.event && v.event !== 'Something else' && `Event: ${v.event}`, v.format && `I’d like: ${LIKES[v.format] || v.format}`, `Date: ${v.date}`,
      v.guests && `Guests: ${v.guests}`, v.place && `Where: ${v.place}`, v.message && ' ', v.message, ' ',
      v.name, v.email, v.phone, trick.solved && ' ', trick.solved && `P.S. My card was ${trick.card.spoken}.`,
    ]
    const label = button.textContent
    button.disabled = posts
    if (posts) button.textContent = 'Sending'
    try {
      const { how, body } = await send({ subject: about.subject, lines, fields: { ...v, card: trick.solved ? trick.card.name : '' } })
      if (how === 'posted') {
        after.innerHTML = '<h3 class="display">Got it.</h3><p class="lead"></p>'
        $('p', after).textContent = `I’ll write back within 24 hours, to ${v.email}.`
      } else {
        after.innerHTML = `<h3 class="display">Now press send.</h3>
          <p class="lead">Your email app should be open with everything written out. Send it from there and I’ll write back within 24 hours.</p>
          <p>Nothing opened? Copy the message and send it to <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
          <pre tabindex="0"></pre>
          <p class="acts"><button class="btn btn-black" type="button" data-copy>Copy the message</button><button class="link" type="button" data-back>Back to the form</button></p>`
        $('pre', after).textContent = body
        $('[data-copy]', after).addEventListener('click', async (ev) => { ev.currentTarget.textContent = (await copyText(body)) ? 'Copied' : 'Select the text above to copy it' })
        $('[data-back]', after).addEventListener('click', again)
      }
      // Whoever books first still gets the end of the trick.
      if (trick.card && !trick.solved) after.insertAdjacentHTML('beforeend', '<p data-owed>Now, about your card. <a href="#card">Show me</a></p>')
      note.hidden = true      // it is written, so nothing can be added any more
      form.classList.add('is-done')
      after.hidden = false
      after.focus({ preventScroll: true })
      const top = form.getBoundingClientRect().top
      if (top < 90) goTo(scrollY + top - 110)
    } catch {
      say(`That didn’t go through. Please write to ${EMAIL} or call ${PHONE}.`)
      after.hidden = false
      after.innerHTML = `<p>That didn’t go through. Please try again, write to <a href="mailto:${EMAIL}">${EMAIL}</a>, or call <a href="tel:+18324952427">${PHONE}</a>.</p>`
    }
    button.disabled = false
    button.textContent = label
  })
}
