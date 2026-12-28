// "Is this your card?" He is holding the queen of diamonds, which was never in the deck.
import { $, $$, calm, gsap, lerp, onScreen, smooth, span } from '../app.js'
import { trick } from '../lib/trick.js'

export function gag() {
  const root = $('.gag')
  const img = $('img', root)
  const reply = $('.gag-reply', root)
  const face = { v: 0 }
  const ask = (answer) => {
    root.dataset.state = answer
    if (!trick.card) reply.innerHTML = 'It can’t be. You never took one. <a href="#pick">Pick&nbsp;a&nbsp;card</a>'
    else reply.textContent = answer === 'no' ? 'No. That’s the one I kept.' : 'You’re very kind. It isn’t. That’s the one I kept.'
    reply.tabIndex = -1
    reply.focus({ preventScroll: true })
    // The light goes back to his face. He does not blink.
    if (!calm) gsap.to(face, { v: 1, duration: 1.1, delay: 0.2, ease: 'power3.inOut', overwrite: true })
  }
  // Nobody took a card? Then he has nothing to find.
  const pre = () => { $('.gag-pre', root).hidden = !trick.card }
  trick.on(pre)
  pre()
  $$('[data-say]', root).forEach((b) => b.addEventListener('click', () => ask(b.dataset.say)))
  trick.on(() => { if (!trick.solved) { root.dataset.state = 'ask'; reply.textContent = ''; gsap.killTweensOf(face); face.v = 0 } })
  if (calm) return
  // The light starts on his face and swings across to the raised hand.
  let seen = false
  onScreen(root, (on) => { seen = on })
  gsap.ticker.add(() => {
    if (!seen) return
    const k = smooth(span(-root.getBoundingClientRect().top / innerHeight, -0.72, -0.08)) * (1 - face.v)
    img.style.transform = `translate(${lerp(-44.4, 0, k).toFixed(3)}%, ${lerp(2.4, 0, k).toFixed(3)}%)`
  })
}
