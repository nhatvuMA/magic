// The ending. The red chapter lifts like a curtain, and behind it stands the photograph from the
// beginning, as tall as the screen. The card over his palm is still out of focus. Then it turns,
// comes into focus, and it is the one the visitor signed.
//
// The curtain is nothing but the page scrolling: the stage waits behind it and stays put. What
// happens on the stage keeps its own time, so an uneven swipe cannot make it stutter, and each
// frame only moves and fades pictures that were finished before.
import { $, calm, clamp, gsap, handheld, lerp, near, onScreen, say, smooth, span } from '../app.js'
import { mixQuad, quadMatrix } from '../lib/quad.js'
import { drawFace } from '../lib/cards.js'
import { inkImage, trick } from '../lib/trick.js'
import { FLOAT, PHOTO, PRINT, REST } from '../lib/photo.js'
import { developCard, developLarge } from '../lib/develop.js'

const PW = PHOTO.w, PH = PHOTO.h
// Heights in the photograph, the far side of his head, and the middle of the card.
const HAIR = 195, FINGERS = 2560, HEAD = 1640, MID = [1212, 2040]
const CARD_W = 353
// Seconds on the stage's own clock: the card turns, is sharp, he names it, says the rest.
const TURN = 1.8, SHARP = 3.2, NAME = 4.6, REST_OF_IT = 5.3, END = 6.2
const SEEN = 0.5            // how far the curtain has to be up before the whole card can be seen
// The card in steps from out of focus to sharp, in photograph pixels.
const STEPS = [30, 19, 12, 7.5]

export function finale() {
  const root = $('.fin')
  const stage = $('.fin-stage', root)
  const el = {
    cam: $('.fin-cam', root), photo: $('.fin-photo', root), card: $('.fin-card', root),
    safe: $('.fin-safe', root), look: $('.fin-look', root), end: $('.fin-end', root), name: $('.fin-end h2', root),
  }
  near(root, () => { for (const im of root.querySelectorAll('img')) { im.loading = 'eager'; im.decode?.().catch(() => {}) } }, '250% 0px')

  // ---------- where everything stands ----------
  let geo = null
  /** The photograph at k screen pixels for each of its own, standing with a given height at y. */
  const place = (k, at, y, x) => ({ k, x, y: y - at * k })
  /** The same picture a little smaller, around the card. */
  const back = ({ k, x, y }, s) => ({ k: k * s, x: x + MID[0] * k * (1 - s), y: y + MID[1] * k * (1 - s) })

  function layout() {
    const w = stage.clientWidth, h = el.safe.clientHeight      // the part no browser bar ever covers
    if (!w) return
    const links = $('.nav-links'), bar = $('.nav').offsetHeight, gutter = parseFloat(getComputedStyle(el.end).right) || 20
    const tall = w / h < 1.12
    root.toggleAttribute('data-tall', tall)
    let start, close, words
    if (!tall) {
      // He stands on the left and the words begin where he ends, level with the card.
      const k = h * 0.000402
      const x = Math.max(w * 0.54 - PW * k - h * 0.049, -150 * k)
      const from = x + PW * k + h * 0.049
      // Where the header's links reach as far as his head, he stands a little lower.
      const crowded = links.offsetWidth && $('.nav-do').offsetLeft - 70 - links.offsetWidth < x + HEAD * k
      close = words = place(k, 0, crowded ? 0 : h * -0.0267, x)
      start = back(close, 0.95)
      const size = clamp(Math.min((w - from - gutter) / 7.15, h * 0.0935), 26, 150)
      Object.assign(el.end.style, { left: `${from}px`, bottom: `${h - words.y - 2346 * k}px`, fontSize: `${size}px` })
      Object.assign(el.look.style, { left: `${from}px`, bottom: '', top: `${words.y + MID[1] * k}px` })
    } else {
      // He fills the width, and the words stand below his hand. The name of the card takes one line,
      // so the photograph gets the height.
      const small = w < 600, foot = Math.max(20, h * 0.03), size = parseFloat(getComputedStyle(el.name).fontSize) || 1
      el.end.style.fontSize = `${clamp(Math.min(((w - gutter * 2) * size) / (el.name.offsetWidth || 1), h * 0.066), 20, 96)}px`
      Object.assign(el.end.style, { left: '', bottom: `${foot}px` })
      Object.assign(el.look.style, { left: '', top: '', bottom: `${foot}px` })
      const fit = (low, most) => {
        const k = Math.min(small ? (w * most) / PW : 9, (low - bar + 6) / (FINGERS - HAIR))
        return place(k, FINGERS, low, PW * k > w ? clamp(w / 2 - 1230 * k, w - PW * k, 0) : w / 2 - 1080 * k)
      }
      words = fit(h - foot - el.end.offsetHeight - 10, 1.2)
      close = fit(h - foot - el.look.offsetHeight - 14, 1.38)
      start = back(close, 0.96)
    }
    const k = Math.max(close.k, words.k), cardW = CARD_W * k
    geo = { w, h, k, start, close, words, cardW, cardH: cardW * (PRINT.h / PRINT.w) }
    Object.assign(el.cam.style, { width: `${PW * k}px`, height: `${PH * k}px` })
    Object.assign(el.card.style, { width: `${geo.cardW}px`, height: `${geo.cardH}px` })
    frame()
  }

  // ---------- the card ----------
  const flat = Object.assign(document.createElement('canvas'), { width: 820, height: 1145 })
  let looks = []             // as the camera saw it, from out of focus to sharp
  let label = ''             // nobody hears it before the others can read it
  const name = () => el.card.setAttribute('aria-label', (clock >= NAME && label) || 'A playing card, out of focus')
  async function paint() {
    const c = flat, x = c.getContext('2d')
    let ink = null
    if (trick.card) {
      ink = await inkImage()
      drawFace(x, trick.face, c.width, c.height, { rounded: false })
      label = `Your card, ${trick.card.spoken}${trick.signed ? ', with your signature on it' : ''}`
    } else {
      // Nobody picked: then the photograph already said so.
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
      x.fillStyle = '#000'
      x.textAlign = 'left'
      x.font = "900 200px 'Science Gothic'"
      // Safari has no narrow letters here, so it gets the normal ones pressed together a little.
      const press = 'fontStretch' in x ? 1 : 0.91
      if (press === 1) x.fontStretch = 'condensed'
      const lines = ['You', 'won’t', 'pick', 'a card.']
      const k = Math.min(1.3, (c.width - 140) / (press * Math.max(...lines.map((l) => x.measureText(l).width))))
      // High enough that his thumb never covers a word.
      x.save(); x.translate(70, 88 + 150 * k); x.scale(k * press, k)
      lines.forEach((l, i) => x.fillText(l, 0, i * 222))
      x.restore()
      label = 'A card that reads: You won’t pick a card.'
    }
    // He names it. The two halves never break apart in the middle.
    el.name.textContent = trick.card ? `${trick.card.spoken.replace(/^t/, 'T').replace(/ of /, ' of\u00a0')}.` : 'You won’t pick a\u00a0card.'
    root.toggleAttribute('data-picked', !!trick.card)
    looks = await developCard(c, ink, STEPS)
    // The sharper one always lies below the softer one and shows as that fades.
    el.card.replaceChildren(...looks.map(({ canvas, margin }) => {
      Object.assign(canvas.style, { left: `${-margin * 100}%`, width: `${100 + margin * 200}%`, top: `${(-margin * 100 * PRINT.w) / PRINT.h}%`, height: `${100 + (margin * 200 * PRINT.w) / PRINT.h}%` })
      return canvas
    }).reverse())
    root.dataset.printed = ''
    layout()
    name()
  }
  // Drawn as soon as there is a card, and otherwise not before the end comes near.
  const calmly = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 350)))
  let drawn = `${trick.face}${trick.ink}`
  let painted = null
  const ready = () => (painted ||= document.fonts.ready.then(calmly).then(paint))
  if (trick.card) ready()
  near(root, ready, '400% 0px')
  trick.on(() => {
    const id = `${trick.face}${trick.ink}`
    if (id === drawn) return
    drawn = id
    painted = (painted || document.fonts.ready).then(calmly).then(paint)
  })

  // ---------- one frame ----------
  let clock = calm || trick.solved ? END : 0
  let time = 0
  let told = trick.solved, found = trick.solved      // said out loud, and really looked at
  let seen = false
  let since = 0
  trick.on(() => { if (!trick.solved) { told = found = false; if (!calm) clock = 0 } })
  const flags = {}
  const flag = (key, v) => { if (flags[key] !== v) { flags[key] = v; root.toggleAttribute(`data-${key}`, v); if (key === 'name') name() } }
  /** How far the curtain is up, in screens: 1 is all the way. Without one, how far the chapter has come. */
  const curtain = () => (calm ? 1 : 0) - root.getBoundingClientRect().top / stage.clientHeight

  function frame() {
    const g = geo
    if (!g) return
    const f = smooth(span(clock, TURN, SHARP))                         // the lens finds the card
    const n = smooth(span(clock, TURN - 0.2, SHARP + 0.3))             // and the picture comes a little closer
    const m = smooth(span(clock, NAME - 0.45, NAME + 0.65))            // then it makes room for the words
    const at = (key) => lerp(lerp(g.start[key], g.close[key], n), g.words[key], m)
    el.cam.style.transform = `translate(${at('x').toFixed(2)}px, ${at('y').toFixed(2)}px) scale(${(at('k') / g.k).toFixed(5)})`

    // First it hangs closer to the lens and moves a little in the air. Then it is further back, still, and can be read.
    const bob = Math.sin(time * 1.5) * (1 - f)
    const hang = FLOAT.map(([x, y], i) => [x + bob * (i % 2 ? 5 : -4), y + bob * 13])
    el.card.style.transform = quadMatrix(g.cardW, g.cardH, mixQuad(hang, REST, f).map(([x, y]) => [x * g.k, y * g.k]))
    const s = f * (looks.length - 1)
    looks.forEach(({ canvas }, i) => {
      const o = i === Math.floor(s) ? 1 - smooth(span(s - i, 0.35, 1)) : i === Math.floor(s) + 1 ? smooth(span(s - i + 1, 0, 0.65)) : 0
      canvas.style.visibility = o > 0 ? 'visible' : 'hidden'
      canvas.style.opacity = o.toFixed(3)
    })

    flag('look', clock < TURN)
    flag('name', clock >= NAME)
    flag('rest', clock >= REST_OF_IT)
    // Found, once they have had a moment to see it. Flying past on the way to the form does not count.
    const c = curtain()
    if (clock >= SHARP && seen && (calm || (c > SEEN && c < 2.6)) && !found) {
      const now = performance.now()
      since ||= now
      if (now - since > 400) { found = true; if (trick.card) trick.set({ solved: true }) }
      else if (calm) setTimeout(frame, 450)
    } else since = 0
    if (clock >= NAME && !told && seen) { told = true; say(trick.card ? `The card over his palm is in focus now. It is ${trick.card.spoken}${trick.signed ? ', with your signature on it' : ''}.` : 'The card over his palm is in focus now. It reads: You won’t pick a card.') }
  }

  // With reduced motion the last picture is simply there, so it counts once it is looked at.
  onScreen(root, (on) => {
    seen = on
    if (calm && on) frame()
    // Whoever hurried past has not seen it. It is still out of focus when they come back.
    if (!on && !calm && !found) { clock = 0; told = false; frame() }
  }, calm ? '-35% 0px' : '-2px 0px')      // the form begins exactly where this ends, and touching is not seeing
  let from = 0, onward = true, moved = 0      // which way they are going, and since when they stand still
  if (!calm) gsap.ticker.add((_, ms) => {
    if (!seen || !geo || !looks.length) return
    if (clock >= END && found && told) return      // the picture stands still, and so does this
    const c = curtain(), dt = Math.min(ms, 50) / 1000
    const now = performance.now()
    if (Math.abs(c - from) > 0.01) { onward = c > from; from = c; moved = now }
    if (c < 0.4) return
    time += dt
    // It begins when the photograph is nearly all there, or as soon as they stop to look at the card.
    if (c < 2.6 && (c > 0.72 || (c > SEEN && (clock > TURN || now - moved > 700)))) clock += dt
    // Whoever scrolls on does not have to wait for it. Whoever comes back up from the form came for it.
    if (onward && c > 1.3 && c < 2.3 && clock > 0.1) clock = Math.max(clock, TURN + span(c, 1.3, 1.9) * (END - TURN))
    clock = Math.min(clock, END)
    frame()
  })

  // ---------- save the photo ----------
  $('[data-keep]', root).addEventListener('click', async (e) => {
    const button = e.currentTarget
    const edge = 80, foot = Object.assign(document.createElement('canvas'), { width: PW + edge * 2, height: 188 }), x = foot.getContext('2d')
    x.fillStyle = '#fff'; x.fillRect(0, 0, foot.width, foot.height)
    x.fillStyle = '#000'; x.font = "700 62px 'Science Gothic'"; x.textBaseline = 'middle'
    x.fillText('caesarmagic.com', edge, 98)
    let blob
    try { await ready(); blob = await developLarge(foot, edge) } catch { button.textContent = 'The photo could not load'; return }
    const file = new File([blob], 'caesar-magic.jpg', { type: 'image/jpeg' })
    if (handheld && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }) } catch { /* closed without choosing */ }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    button.textContent = 'Saved'
    setTimeout(() => { button.textContent = 'Save the photo' }, 2600)
  })

  addEventListener('resize', () => { if (!(handheld && innerWidth === geo?.w)) layout() })
  /** Resolves once the darkroom has their card. */
  const card = ready
  return { layout, card, curtain }
}
