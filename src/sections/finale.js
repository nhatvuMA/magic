// The finale. The photograph from the beginning comes back, and the card that was out of
// focus the whole time turns out to be the one the visitor signed.
//
// Everything is placed in photograph pixels (2000 x 3000) and projected to the screen by one
// small camera, so the card stays glued to the picture until it comes out of it.
import { $, calm, clamp, gsap, lerp, near, onScreen, phone, say, smooth, span, touch } from '../app.js'
import { mixQuad, quadMatrix } from '../lib/quad.js'
import { drawFace } from '../lib/cards.js'
import { MARK_H, MARK_PATH, MARK_W } from '../lib/mark.js'
import { inkImage, trick } from '../lib/trick.js'
import { drawPhoto, FLOAT, PHOTO, PRINT, printCard, REST } from '../lib/photo.js'

const PW = PHOTO.w, PH = PHOTO.h
// What the camera looks at, in photograph pixels: the card in the air, then the card and his hand.
const FLOAT_C = [1216, 2066]
const REST_C = [1212, 2058]
const CARD = { w: 353, h: 546 }      // about what the card covers
const PUPIL = [0.802, 0.352]
const FRAMES = 9
const T = 3             // scroll travel, in screens

export function finale() {
  const root = $('.fin')
  const stage = $('.fin-stage', root)
  const el = {
    think: $('.fin-think', root), hush: $('.fin-hush', root), eyes: $('.fin-eyes', root), view: $('.fin-view', root),
    cam: $('.fin-cam', root), card: $('.fin-card', root), face: $('.fin-card canvas', root), dot: $('.fin-dot', root), end: $('.fin-end', root),
  }

  // ---------- his eyes, nine frames from his own film ----------
  const frames = []
  let shut = 0            // frame on screen, 0 closed, 8 open
  let want = 0
  let blinkAt = 0
  near(root, () => {
    for (let i = 0; i < FRAMES; i++) {
      const im = new Image()
      im.src = `/img/eyes/${i}.webp`
      im.decode().then(() => { frames[i] = im; if (i === Math.round(shut)) drawEyes() }, () => {})
    }
  }, '250% 0px')

  let geo = {}
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight
    const small = phone()
    const close = small ? Math.min((w * 0.7) / CARD.w, (h * 0.52) / CARD.h) : (h * 0.54) / CARD.h
    const bar = 68
    // On a phone the words and the button below it have to fit too.
    const printH = small ? Math.min(h * 0.52, w * 1.1, h - bar - 52 - el.end.offsetHeight) : Math.min(h * 0.8, w * 0.52)
    const wide = printH / PH
    const at = [w / 2, h * 0.5]                                       // where the light rests
    const print = small ? [w / 2, bar + printH / 2 + Math.max(14, printH * 0.055)] : [w * 0.29, h * 0.52]
    geo = {
      w, h, small, close, wide, at, print, printH,
      travel: root.offsetHeight - h,
      spot: small ? h * 0.35 : h * 0.43, reach: Math.hypot(w, h) * 0.62,
      c0: [at[0] - close * 0.94 * FLOAT_C[0], at[1] - close * 0.94 * FLOAT_C[1]],
      c1: [at[0] - close * REST_C[0], at[1] - close * REST_C[1]],
      c2: [print[0] - (wide * PW) / 2, print[1] - (wide * PH) / 2],
      cardW: CARD.w * 1.1 * close,
    }
    const px = geo.cardW / PRINT.w
    geo.cardH = PRINT.h * px
    geo.pad = PRINT.pad * px
    Object.assign(el.cam.style, { width: `${PW * close}px`, height: `${PH * close}px`, '--edge': '' })
    el.cam.style.setProperty('--edge', `${(printH * (PW / PH) * 0.04 * close) / wide}px`)
    Object.assign(el.card.style, { width: `${geo.cardW + geo.pad * 2}px`, height: `${geo.cardH + geo.pad * 2}px` })
    Object.assign(el.end.style, small ? { top: `${print[1] + printH / 2 + 22}px`, left: '' } : { top: '', left: `${print[0] + (printH * PW) / PH / 2 + w * 0.055}px` })
    // The eyes fill a wide screen. In a narrower window they are a letterbox band, on a phone with one eye in it.
    const strip = w / h < 1.25
    const band = strip ? { y: h * 0.2, h: h * 0.46 } : { y: 0, h }
    const s = Math.max(w / 1440, band.h / 810)
    const iw = 1440 * s, ih = 810 * s
    const ix = clamp(strip ? w * 0.56 - iw * PUPIL[0] : (w - iw) / 2, w - iw, 0)
    const iy = band.y + (band.h - ih) / 2
    geo.eye = { ix, iy, iw, ih, band, px: ix + iw * PUPIL[0], py: iy + ih * PUPIL[1] }
    // As sharp as the frames and the screen allow.
    geo.fine = clamp(Math.min(devicePixelRatio || 1, 1440 / iw), 1, 2)
    el.eyes.width = w * geo.fine; el.eyes.height = h * geo.fine
    drawEyes()
    frame(true)
  }

  function drawEyes() {
    const im = frames[Math.round(shut)], e = geo.eye
    if (!im || !e) return
    const x = el.eyes.getContext('2d')
    x.setTransform(geo.fine, 0, 0, geo.fine, 0, 0)
    x.clearRect(0, 0, geo.w, geo.h)
    x.save(); x.beginPath(); x.rect(0, e.band.y, geo.w, e.band.h); x.clip()
    x.drawImage(im, e.ix, e.iy, e.iw, e.ih)
    x.restore()
  }

  // ---------- the card ----------
  const flat = Object.assign(document.createElement('canvas'), { width: 820, height: 1145 })
  async function paint() {
    const c = flat, x = c.getContext('2d')
    let ink = null
    if (trick.card) {
      ink = await inkImage()
      drawFace(x, trick.face, c.width, c.height, { rounded: false })
      el.face.setAttribute('aria-label', `Your card, ${trick.card.spoken}${trick.signed ? ', with your signature on it' : ''}`)
      el.think.innerHTML = 'All right.<br>Think of<br>your card.'
      el.hush.textContent = 'Don’t say it out loud.'
    } else {
      // Nobody picked: then the photograph already said so.
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
      x.fillStyle = '#000'
      x.textAlign = 'left'
      x.font = "900 176px 'Science Gothic'"
      try { x.fontStretch = 'condensed' } catch { /* not supported: slightly wider letters */ }
      const lines = ['You', 'won’t', 'pick a', 'card.']
      const widest = Math.max(...lines.map((l) => x.measureText(l).width))
      const k = Math.min(1.25, (c.width - 130) / widest)
      x.save(); x.translate(65, 92); x.scale(k, k)
      lines.forEach((l, i) => x.fillText(l, 0, 150 + i * 178))
      x.restore()
      x.save(); x.translate(65, c.height - 235); x.scale(170 / MARK_H, 170 / MARK_H); x.fill(new Path2D(MARK_PATH), 'evenodd'); x.restore()
      el.face.setAttribute('aria-label', 'A card that reads: You won’t pick a card.')
      el.think.innerHTML = 'You never<br>took a card.'
      el.hush.textContent = 'I know.'
    }
    root.toggleAttribute('data-picked', !!trick.card)
    $('h2', el.end).textContent = trick.card ? 'You become part of it.' : 'There’s still time.'
    printCard(c, ink, el.face)
  }
  // It takes a moment, so it is done while nothing else is going on, and only for a new card.
  const calmly = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 350)))
  let drawn = `${trick.face}${trick.ink}`
  let painted = document.fonts.ready.then(paint)
  trick.on(() => {
    const id = `${trick.face}${trick.ink}`
    if (id === drawn) return
    drawn = id
    painted = painted.then(calmly).then(paint)
  })

  // ---------- one frame ----------
  let last = {}
  let told = false
  let seen = false
  let still = { t: -1, at: 0 }     // since when the page has been standing still
  let since = 0
  trick.on(() => { if (!trick.solved) told = false })
  const set = (node, key, v) => { const id = `${node.className}${key}`; if (last[id] !== v) { last[id] = v; node.style[key] = v } }
  const flag = (name, v) => { if (last[name] !== v) { last[name] = v; root.toggleAttribute(`data-${name}`, v) } }

  function frame() {
    const g = geo
    if (!g.w) return
    // Read where the chapter is, not where it was: the page can still grow while it loads.
    const t = calm ? T : (T * -root.getBoundingClientRect().top) / g.travel
    const now = performance.now() / 1000

    // Whoever stops before the photograph is sharp may be waiting for it. It is waiting for them.
    if (Math.abs(t - still.t) > 0.004) still = { t, at: now }
    flag('wait', !calm && t > -0.04 && t < 2.3 && now - still.at > 4.5)
    flag('think', t > -0.34 && t < 0.42)
    const eyes = smooth(span(t, 0.44, 0.7))
    const iris = span(t, 1.14, 1.36)
    const eyesOn = eyes > 0 && iris < 1
    set(el.eyes, 'visibility', eyesOn ? 'visible' : 'hidden')
    flag('eyes', eyesOn)
    if (eyesOn) {
      set(el.eyes, 'opacity', eyes.toFixed(3))
      const r = lerp(Math.hypot(g.w, g.h), 7, Math.pow(iris, 0.42))
      set(el.eyes, 'clipPath', iris > 0 ? `circle(${r.toFixed(1)}px at ${g.eye.px.toFixed(1)}px ${g.eye.py.toFixed(1)}px)` : 'none')
    }
    want = t > 0.78 ? FRAMES - 1 : 0
    flag('hush', t > 0.84 && t < 1.14)

    // The light leaves his eye as a single point and lands on the photograph.
    const hop = span(t, 1.36, 1.5)
    const open = span(t, 1.5, 1.74)
    const dotOn = iris >= 0.97 && open < 0.06
    set(el.dot, 'visibility', dotOn ? 'visible' : 'hidden')
    if (dotOn) {
      const k = smooth(hop)
      const x = lerp(g.eye.px, g.at[0], k), y = lerp(g.eye.py, g.at[1], k) - Math.sin(k * Math.PI) * g.h * 0.09
      el.dot.style.transform = `translate(${x}px, ${y}px)`
    }

    const on = open > 0
    set(el.view, 'visibility', on ? 'visible' : 'hidden')
    if (!on) { flag('end', false); return }

    const f = smooth(span(t, 1.8, 2.26))       // the focus ring
    const b = smooth(span(t, 2.46, 2.84))       // the camera pulls back to the whole print
    // Zoom around a fixed point, so pulling back feels like one move.
    const k1 = lerp(g.close * 0.94, g.close, f)
    const c1 = [lerp(g.c0[0], g.c1[0], f), lerp(g.c0[1], g.c1[1], f)]
    const k = k1 * Math.pow(g.wide / k1, b)
    const m = b > 0 ? (k - k1) / (g.wide - k1) : 0
    const cx = lerp(c1[0], g.c2[0], m), cy = lerp(c1[1], g.c2[1], m)
    const turn = -3.4 * b
    const mx = cx + (k * PW) / 2, my = cy + (k * PH) / 2
    el.cam.style.transform = `translate(${mx.toFixed(2)}px, ${my.toFixed(2)}px) rotate(${turn.toFixed(3)}deg) scale(${(k / g.close).toFixed(5)}) translate(-50%, -50%)`

    const r = b > 0 ? lerp(g.spot, g.reach * 1.5, b) : lerp(7, g.spot, smooth(open))
    const clip = b >= 1 ? 'none' : `circle(${r.toFixed(1)}px at ${g.at[0]}px ${g.at[1]}px)`
    set(el.view, 'clipPath', clip)

    // The card: hanging close to the lens, then further back, where it can be read.
    // It hovers until the picture is a picture again.
    const bob = calm ? 0 : Math.sin(now * 1.5) * (1 - b)
    const hang = FLOAT.map(([x, y], i) => [x + bob * (i % 2 ? 5 : -4), y + bob * 13])
    const rest = REST.map(([x, y], i) => [x + bob * (i % 2 ? 1.5 : -1.5), y + bob * 4])
    const q = mixQuad(hang, rest, f).map(([x, y]) => [x * g.close, y * g.close])
    el.card.style.transform = `${quadMatrix(g.cardW, g.cardH, q)} translate(${-g.pad}px, ${-g.pad}px)`
    const blur = g.cardW * 0.05 * Math.pow(1 - f, 1.15)
    set(el.card, 'filter', blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : 'none')
    flag('end', b > 0.82)
    // Found, once they have had a moment to see it. Flying past on the way to the form does not count.
    if (f > 0.98 && t < T + 0.4 && seen && trick.card && !trick.solved) {
      since ||= now
      if (now - since > 0.4) trick.set({ solved: true })
      else if (calm) setTimeout(frame, 450)
    } else since = 0
    if (b > 0.82 && !told) { told = true; say(trick.card ? `The card above his palm is in focus now. It is ${trick.card.spoken}. Your card.` : 'The card above his palm is in focus now. It reads: You won’t pick a card.') }
  }

  function step() {
    // Lids move in real time, whatever the scroll is doing. Now and then he blinks.
    const now = performance.now()
    if (want === FRAMES - 1 && shut >= want && !blinkAt) blinkAt = now + 2600 + Math.random() * 2200
    if (blinkAt && now > blinkAt) { shut = 2; blinkAt = 0; drawEyes() }
    if (Math.abs(want - shut) > 0.01) {
      const before = Math.round(shut)
      shut = clamp(shut + Math.sign(want - shut) * 0.42, 0, FRAMES - 1)
      if (Math.abs(want - shut) < 0.42) shut = want
      if (Math.round(shut) !== before) drawEyes()
    }
    frame()
  }

  // With reduced motion the last picture is simply there, so it counts once it is looked at.
  onScreen(root, (on) => { seen = on; if (calm && on) frame() }, calm ? '-35% 0px' : '40% 0px')
  if (!calm) gsap.ticker.add(() => { if (seen) step() })

  // ---------- keep the photo ----------
  $('[data-keep]', root).addEventListener('click', async (e) => {
    const button = e.currentTarget
    const im = new Image(), hand = new Image()
    im.src = '/img/finale-m.webp'
    hand.src = '/img/finale-hand.webp'
    try { await Promise.all([im.decode(), hand.decode(), painted]) } catch { button.textContent = 'The photo could not load'; return }
    const w = 1100, h = 1650, edge = 44
    const c = document.createElement('canvas')
    c.width = w + edge * 2; c.height = h + edge + 104
    const x = c.getContext('2d')
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
    drawPhoto(x, im, hand, el.face, edge, edge, w)
    x.fillStyle = '#000'; x.font = "700 34px 'Science Gothic'"; x.textBaseline = 'middle'
    x.fillText('caesarmagic.com', edge, h + edge + 54)
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))
    const file = new File([blob], 'caesar-and-you.jpg', { type: 'image/jpeg' })
    if (touch && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }) } catch { /* closed without choosing */ }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    button.textContent = 'Saved'
    setTimeout(() => { button.textContent = 'Keep the photo' }, 2600)
  })

  addEventListener('resize', () => { if (!(touch && innerWidth === geo.w)) layout() })
  /** The card face, once it is drawn with everything known about it. */
  const card = async () => { await painted; return el.face }
  return { layout, card }
}
