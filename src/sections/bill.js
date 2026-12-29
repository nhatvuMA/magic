// His clients lie on the table as cards, face down, and turn over as the visitor arrives. The faces
// are as white as the page, so once a card is up there is no card any more. Only the logo is left.
import { $, calm, clamp, gsap, lenis, wait } from '../app.js'
import { drawBack } from '../lib/cards.js'

const CARD = 1.229 // the width of a card, measured in rows (page.css: 0.88 of a row high, 88 to 63)

export function bill() {
  if (calm) return
  const wall = $('.wall'), all = [...wall.children]

  // One picture of the back for all of them, lying on its side.
  const c = document.createElement('canvas')
  c.width = 616; c.height = 441
  drawBack(c.getContext('2d'), c.width, c.height, { rounded: false })
  c.toBlob((b) => { if (b) wall.style.setProperty('--back', `url(${URL.createObjectURL(b)})`) })

  // Logos the visitor is already looking at, after a reload, stay what they are.
  const cards = all.filter((li) => { const r = li.getBoundingClientRect(); return r.bottom <= 0 || r.top >= innerHeight }).map((li) => {
    const img = li.firstElementChild
    const [box, up, back] = ['lies', 'lies-up', 'lies-back'].map((name) => Object.assign(document.createElement('span'), { className: name }))
    const w = parseFloat(li.style.getPropertyValue('--w')), h = w * img.getAttribute('height') / img.getAttribute('width')
    return { li, img, box, up, back, w, fit: Math.min(0.86, 1.06 / w, 0.7 / h) }
  })
  if (!cards.length) return
  for (const { li, img, box, up, back } of cards) {
    // Earlier cards lie on top, so no back ever covers a logo that is already up.
    li.style.zIndex = all.length - all.indexOf(li)
    up.append(img)
    box.append(up, back)
    li.append(box)
  }
  // Nobody lays cards down straight. While a logo is on a card it sits in the middle, and small enough to fit.
  gsap.set(cards.map((k) => k.box), { rotation: (i) => Math.sin(i * 12.9 + 1) * 5, x: (i) => Math.sin(i * 7.3) * 7, y: (i) => Math.abs(Math.cos(i * 4.1)) * 6 })
  gsap.set(cards.map((k) => k.up), { rotationY: -90, opacity: 0, '--edge': 1 })
  gsap.set(cards.map((k) => k.img), { scale: (i) => cards[i].fit, xPercent: (i) => (CARD / cards[i].w - 1) * 50 })

  const turn = ({ li, img, box, up, back }, delay) => gsap.timeline({ delay, onComplete() { back.remove(); li.classList.add('is-up'); gsap.set([box, up, img], { clearProps: 'all' }) } })
    .to(box, { scale: 1.12, duration: 0.28, ease: 'power2.out' }, 0)
    .to(back, { rotationY: 90, duration: 0.24, ease: 'power2.in' }, 0.05)
    .set(back, { opacity: 0 })
    .set(up, { opacity: 1 }, '<')
    .to(up, { rotationY: 0, duration: 0.42, ease: 'power3.out' })
    .to(box, { scale: 1, rotation: 0, x: 0, y: 0, duration: 0.5, ease: 'power2.inOut' }, 0.34)
    // First the card melts into the page. Then the logo grows and moves to the edge of its column.
    .to(up, { '--edge': 0, duration: 0.3 }, 0.54)
    .to(img, { scale: 1, xPercent: 0, duration: 0.55, ease: 'back.out(1.5)' }, 0.66)

  const io = new IntersectionObserver((es) => {
    // Whoever races past still gets to read the names: the faster the scroll, the faster the cards.
    const pace = clamp(Math.abs(lenis.velocity) / 15, 1, 4)
    es.filter((e) => e.isIntersecting).forEach((e, n) => {
      io.unobserve(e.target)
      const card = cards.find((k) => k.li === e.target)
      // On a slow line a card waits for its logo, so none turns up blank.
      Promise.race([card.img.decode().catch(() => {}), wait(3000)]).then(() => turn(card, n * 0.055 / pace).timeScale(pace))
    })
  }, { threshold: 0.35 })
  cards.forEach((k) => io.observe(k.li))
}
