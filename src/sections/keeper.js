// The photograph never leaves the visitor's sight. It is shown large before the pick, then
// waits beside the booking button until the finale needs it. The card in it is out of focus, so
// nobody notices when it becomes theirs.
import { $, calm, gsap } from '../app.js'
import { trick } from '../lib/trick.js'
import { drawPhoto } from '../lib/photo.js'
import { AT } from './act.js'

export function keeper(last) {
  const button = $('.nav-photo')
  const img = $('img', button)
  const tip = $('.nav-tip')
  const print = $('.plant img')
  const fin = $('.fin')
  const act = $('.act')
  const stage = $('.stage')
  const plain = img.src
  let state = 'off'
  let timer

  const words = () => (trick.solved ? 'Told you.' : trick.card ? 'Not yet.' : 'Taken before you got here.')
  function label() {
    button.setAttribute('aria-label', trick.solved ? 'The photograph of Caesar, with your card in it' : 'A photograph of Caesar. The card over his open palm is out of focus.')
  }

  /** Fly from the large print to its place in the header. */
  function land() {
    const a = print.getBoundingClientRect(), b = button.getBoundingClientRect()
    const seen = a.width && a.bottom > 0 && a.top < innerHeight && scrollY < act.offsetTop + (AT.film + 0.5) * stage.clientHeight
    if (calm || !seen) { gsap.fromTo(button, { scale: 0.4 }, { scale: 1, duration: calm ? 0 : 0.45, ease: 'back.out(2)', clearProps: 'transform' }); return }
    gsap.fromTo(button, { x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2, scale: a.height / b.height, rotation: -9 },
      { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.85, ease: 'power3.inOut', clearProps: 'transform' })
  }

  function read() {
    const y = scrollY - act.offsetTop
    const t = (scrollY - fin.offsetTop) / innerHeight
    const past = scrollY > fin.offsetTop + fin.offsetHeight - innerHeight * 0.62
    const next = y < AT.film * stage.clientHeight ? 'off' : t > 0.4 && !past ? 'away' : 'on'
    if (next === state) return
    state = next
    gsap.killTweensOf(button)
    gsap.set(button, { clearProps: 'transform' })
    button.classList.toggle('is-on', next === 'on')
    document.documentElement.classList.toggle('has-photo', next === 'on')
    if (next === 'on') land()
    else hush()
  }

  const hush = () => { clearTimeout(timer); tip.classList.remove('is-on') }
  button.addEventListener('click', () => {
    clearTimeout(timer)
    tip.textContent = words()
    tip.classList.add('is-on')
    timer = setTimeout(hush, 2400)
    gsap.fromTo(button, { rotation: 0 }, { rotation: 7, duration: 0.09, repeat: 3, yoyo: true, clearProps: 'transform' })
  })

  // Three states of one photograph. As it was. With their card in the air, out of focus, which
  // happens while the deck flies apart. And with their card sharp, once they have seen it.
  let plate
  const load = (src) => { const im = new Image(); im.src = src; return im.decode().then(() => im) }
  /** The small picture with their card in it, as an image that is ready to be shown. */
  async function picture(sharp) {
    plate ||= Promise.all([load('/img/finale-m.webp'), load('/img/finale-hand.webp')])
    const [[photo, hand], card] = await Promise.all([plate, last.card()])
    const c = document.createElement('canvas')
    c.width = 560; c.height = 840
    drawPhoto(c.getContext('2d'), photo, hand, card, 0, 0, c.width, sharp)
    return (await load(c.toDataURL('image/jpeg', 0.9))).src
  }
  let shown = ''
  let soft = null               // made while they watch the shuffle, so the switch itself takes no time
  async function develop() {
    label()
    const want = trick.solved ? 'sharp' : trick.planted ? 'soft' : 'plain'
    const key = `${trick.face}${trick.ink}`
    if (trick.card && soft?.key !== key) soft = { key, url: picture(false) }
    const id = `${want}${key}`
    if (id === shown) return
    shown = id
    try {
      const url = want === 'plain' ? plain : await (want === 'soft' ? soft.url : picture(true))
      if (id === shown) img.src = print.src = url          // unless something newer has happened meanwhile
    } catch { plate = null; soft = null; shown = '' }
  }
  trick.on(develop)
  develop()

  // Only somebody who took a card has volunteered. And whoever went past the reveal, straight to
  // the form, was promised their card before the end of the page.
  const bye = () => { $('.foot-bye').textContent = trick.card ? 'Thanks for volunteering.' : 'Thanks for coming.'; $('.foot-card').hidden = !trick.card || trick.solved }
  trick.on(bye)
  bye()

  addEventListener('scroll', read, { passive: true })
  addEventListener('resize', read)
  read()

  return { read }
}
