// His clients lie on the table as cards, face down, and turn over as the visitor arrives. The faces
// are as white as the page, so once a card is up there is no card any more. Only the logo is left.
import { $, calm, gsap, wait } from '../app.js'
import { drawBack } from '../lib/cards.js'

export function bill() {
  if (calm) return
  const wall = $('.wall')

  // One picture of the back for all of them, lying on its side.
  const c = document.createElement('canvas')
  c.width = 616; c.height = 441
  drawBack(c.getContext('2d'), c.width, c.height, { rounded: false })
  wall.style.setProperty('--back', `url(${c.toDataURL()})`)

  const cards = [...wall.children].map((li, i) => {
    const img = li.firstElementChild
    const [box, up, back] = ['lies', 'lies-up', 'lies-back'].map((name) => Object.assign(document.createElement('span'), { className: name }))
    up.append(img)
    box.append(up, back)
    li.append(box)
    // Nobody lays cards down straight. The logo is a little smaller while it still has to fit on one.
    const w = parseFloat(li.style.getPropertyValue('--w')), h = w * img.height / img.width
    gsap.set(box, { rotation: Math.sin(i * 12.9 + 1) * 5, x: Math.sin(i * 7.3) * 7, y: Math.cos(i * 4.1) * 6 })
    gsap.set(up, { rotationY: -90, opacity: 0 })
    gsap.set(img, { scale: Math.min(0.86, 1.06 / w, 0.7 / h) })
    return { li, img, box, up, back }
  })

  const turn = ({ li, img, box, up, back }, delay) => gsap.timeline({ delay, onComplete() { back.remove(); li.classList.add('is-up'); gsap.set([box, up, img], { clearProps: 'all' }) } })
    .to(box, { scale: 1.12, duration: 0.28, ease: 'power2.out' }, 0)
    .to(back, { rotationY: 90, duration: 0.24, ease: 'power2.in' }, 0.05)
    .set(back, { opacity: 0 })
    .set(up, { opacity: 1 }, '<')
    .to(up, { rotationY: 0, duration: 0.42, ease: 'power3.out' })
    .to(box, { scale: 1, rotation: 0, x: 0, y: 0, duration: 0.5, ease: 'power2.inOut' }, 0.34)
    .to(up, { '--edge': 0, duration: 0.4 }, 0.62)
    .to(img, { scale: 1, duration: 0.55, ease: 'back.out(1.5)' }, 0.62)

  const io = new IntersectionObserver((es) => {
    es.filter((e) => e.isIntersecting).forEach((e, n) => {
      io.unobserve(e.target)
      const card = cards.find((k) => k.li === e.target)
      // On a slow line it waits a moment for its logo, so no card turns up blank.
      Promise.race([card.img.decode().catch(() => {}), wait(1200)]).then(() => turn(card, n * 0.055))
    })
  }, { rootMargin: '0px 0px -5% 0px', threshold: 0.6 })
  cards.forEach((k) => io.observe(k.li))
}
