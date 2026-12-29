// The first act. One sticky stage, three moments:
//   hero   Caesar in the follow spot with the deck in the air. The cards land on him, cover him,
//          fall, and only a photograph is left hanging in the light
//   pick   the heap sweeps up into a fan
//   film   cards come back, lock edge to edge, turn over, and are his film
// Scrolling moves between them. Taking and signing a card runs on its own clock and never holds the page.
import { $, $$, calm, clamp, drift, fingers, goTo, gsap, handheld, hold, lenis, lerp, onScreen, phone, say, smooth, span, stir, touch } from '../app.js'
import { Deck, hasWebGL, LOOK } from '../stage/deck.js'
import { FlatDeck } from '../stage/flat.js'
import { cardInfo } from '../lib/cards.js'
import { inkImage, trick } from '../lib/trick.js'
import { Ink } from '../lib/ink.js'
import { baseline, Line } from '../lib/fit.js'

// Where things happen, in screens of scroll.
export const AT = { fan: 1.32, film: 2.1 }
// The scroll lands the cards on him up to three quarters. From there it happens by itself: they
// cover him, he is gone, they fall. The page can never come to rest on the cover.
// The same goes for the fan: once the words say "Pick a card." it opens all the way.
const GO = 0.4
const PICK = AT.fan - 0.14
let left = false
const story = (y, flat) => {
  left = y > GO || (left && y > GO - 0.07)
  if (!left) return 0.76 * span(y, 0.05, GO)
  // The flat fan has no motion of its own, so it is laid out by the time the words are there.
  return flat ? 2 + span(y, 0.92, PICK) : y >= PICK ? 3 : 2 + span(y, 1.06, AT.fan)
}

export function act() {
  const root = $('#top')
  const stage = $('.stage', root)
  const el = {
    disc: $('.disc', stage), dark: $('.stage-dark', stage), him: $('.him', stage), img: $('.him img', stage),
    name: $('.name-line', stage), deck: $('.deck', stage),
    hit: $('.fan-hit', stage), pad: $('.pad', stage), hint: $('.hint', stage),
    film: $('.film', stage), video: $('.film video', stage), sound: $('[data-sound]', stage), halt: $('[data-halt]', stage),
    plant: $('.plant', stage), print: $('.plant img', stage), cue: $('.cue-light', stage),
  }
  const letters = $$('span', el.name)
  const word = $('.nav-word')
  const wordLetters = $$('span', word)

  const small = Math.min(innerWidth, innerHeight) < 700
  const gl = hasWebGL()
  const deck = gl ? new Deck({ front: el.deck, small, light: handheld, calm }) : new FlatDeck({ stage, front: el.deck })
  if (trick.face != null) { deck.remember(trick.face); deck.turnT = 9 }

  // idle: nothing taken. held, sign: a card in the hand. bury: shuffling. burst: the deck
  // flies apart. done: an empty stage. back: the visitor returns and their card is missing.
  let phase = 'idle'
  let zone = 'hero'
  let y = 0
  let opened = 0                // 0 to 1 while the name spreads out in the opening
  let flood = 0                 // 0 to 1 as the spotlight widens to fill the stage
  let geo = {}
  let outlined = false
  let rested = { y: -1, at: 0 }  // since when the page has been standing still
  let theirs = false            // at "Gone.": they have taken the page over from the glide
  let settled = null            // runs once, as soon as the page has come to rest
  let quit = () => {}
  const setPhase = (p) => { phase = p; stage.dataset.phase = p; rested.at = performance.now(); if (p !== 'done') quit() }
  const setZone = (z) => { zone = z; stage.dataset.zone = z }
  setPhase(trick.card ? 'back' : 'idle')
  setZone('hero')

  // ---------- the name, set to the exact width of the stage ----------
  const wordmark = new Line(letters)
  const line = $('[data-idle]', stage)
  if (touch) line.textContent = 'Slide along the fan. Let go to take one.'
  let idle
  const offs = letters.map(() => 0)
  const pull = letters.map(() => 0)
  const ptr = { x: -1, on: false }

  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight
    if (!w || !h) return
    const mobile = phone()
    const pad = mobile ? 14 : Math.max(20, w * 0.022)
    wordmark.measure()
    // His name is as tall as it can be without touching the words. The letters are 0.72 of their size.
    const copy = $('.hero-copy', stage), side = $('.hero-side', stage)
    const floor = mobile ? copy.offsetHeight + 34 : h * 0.036
    const words = mobile ? 0 : Math.max(copy.offsetTop + copy.offsetHeight, side.offsetTop + side.offsetHeight)
    const size = wordmark.size(w - pad * 2, Math.min(h * (mobile || h < 480 ? 0.3 : 0.42), (h - floor - words - 12) / 0.72))
    el.name.style.fontSize = `${size}px`
    const base = baseline(el.name)
    const disc = parseFloat(getComputedStyle(el.disc).width) / 2
    const box = el.img.getBoundingClientRect(), s = stage.getBoundingClientRect()
    deck.body = box.height ? { x: (w - box.width) / 2, y: box.top - s.top, w: box.width, h: box.height } : null
    if (gl && !outlined && el.img.naturalWidth) { outlined = true; deck.outline(el.img) }
    geo = {
      w, h, pad, size, mobile, disc,
      nameY: h - floor - base * size,
      discY: el.disc.offsetTop + el.disc.offsetHeight / 2, pickY: h * 0.495,
      eyesY: box.height ? box.top - s.top + box.height * 0.2315 : h * 0.31,
      reach: Math.hypot(w, h) * 0.72,
    }
    // The photograph hangs where he stood, then moves to its own place: from there the trick needs the room.
    const pw = mobile ? Math.min(w * 0.5, h * 0.255) : Math.min(disc * 0.84, h * 0.34)
    geo.print = {
      k: pw / el.print.offsetWidth,
      x: w / 2 - el.plant.offsetLeft - el.print.offsetLeft - el.print.offsetWidth / 2,
      y: h * (mobile ? 0.36 : 0.475) - el.plant.offsetTop - el.print.offsetTop - el.print.offsetHeight / 2,
    }
    deck.bar = $('.film-bar', stage).offsetHeight
    deck.room = null
    if (mobile) {
      // Upright screens stack: photograph, words, fan. Then words, card, buttons.
      const plant = $('.plant', stage), top = plant.offsetTop + plant.offsetHeight + 14
      geo.pickY = top + disc
      stage.style.setProperty('--pick-top', `${top}px`)
      const words = $('.on-idle', stage), end = words.offsetTop + words.offsetHeight
      const card = w * 0.235 / (63 / 88)
      const y = Math.max(end + 16 + card * 0.56, end + (h - end) * 0.42)
      deck.fanAt = h / 2 - y
      $('.fan-hit', stage).style.top = `${y - card * 0.75}px`
      deck.room = { top: $('.sign-say', stage).offsetTop + $('.sign-say', stage).offsetHeight + 14, bottom: $('.sign-do', stage).offsetTop - 16 }
    } else {
      $('.fan-hit', stage).style.top = ''
      const words = $('.on-idle', stage)
      deck.words = words.offsetTop + words.offsetHeight
    }
    // Where the words are, so the flying cards can stay out of the way.
    const at = stage.getBoundingClientRect()
    deck.clear = [...$$('[data-clear-of]', stage)].filter((n) => n.offsetWidth).map((n) => { const b = n.getBoundingClientRect(); return { x: b.left - at.left, y: b.top - at.top, w: b.width, h: b.height } })
    // On a wide screen cards may cross his name. On a phone, either way up, the letters are too small for that.
    if (mobile || h < 480) deck.clear.push({ x: pad, y: h - floor - size * 0.72, w: w - pad * 2, h: size * 0.72 })
    deck.resize()
    // The film lies exactly on the wall of cards, which is a little wider than the screen.
    const r = deck.filmRect()
    el.film.style.height = `${r.h}px`
    Object.assign(el.video.style, { width: `${r.w}px`, marginLeft: `${r.x}px`, objectPosition: `50% ${LOOK * 100}%` })
    geo.wide = w / r.h
    placePad()
    fitCut()
    spread()
    // The same letters at the same widths, small, wait in the header.
    letters.forEach((l, i) => { wordLetters[i].style.fontStretch = l.style.fontStretch })
    const ws = parseFloat(getComputedStyle(word).fontSize)
    const wr = word.getBoundingClientRect()
    geo.word = { x: wr.left, y: wr.top, k: ws / size, fade: !word.offsetWidth }
    paint(true)
  }

  function spread() {
    if (!geo.w) return
    const full = geo.w - geo.pad * 2
    const min = wordmark.total(50) * geo.size
    wordmark.set(lerp(Math.min(min, full), full, opened), geo.size, offs)
    geo.nameW = lerp(Math.min(min, full), full, opened)
  }

  // Letters nearest the pointer open up and the others make room.
  function ripple() {
    if (!ptr.on && offs.every((o) => Math.abs(o) < 0.2)) return false
    let live = false
    const full = geo.w - geo.pad * 2
    for (let i = 0; i < letters.length; i++) {
      const c = geo.pad + (full * (i + 0.5)) / letters.length
      const d = (ptr.x - c) / (full / letters.length)
      pull[i] = ptr.on && zone === 'hero' && y < 0.08 ? 46 * Math.exp(-d * d * 0.9) - 9 : 0
      const next = lerp(offs[i], pull[i], 0.12)
      if (Math.abs(next - offs[i]) > 0.05) live = true
      offs[i] = next
    }
    return live
  }

  // ---------- one frame ----------
  let last = {}
  function hint(on) {
    last.wait = on
    stage.toggleAttribute('data-wait', on)
    if (on) el.cue.setAttribute('href', zone === 'pick' ? '#film' : '#pick')
  }
  function paint(force) {
    const { w, h } = geo
    if (!w) return
    const vh = stage.clientHeight
    if (!vh) return              // a hidden or zero-size window: nothing to measure against
    y = clamp((scrollY - root.offsetTop) / vh, 0, 4)

    if (ripple()) spread()
    const gone = y > 0.045
    if (gone !== last.gone) { stage.toggleAttribute('data-gone', gone); dock(gone, last.gone !== undefined); last.gone = gone }

    // Name: from the full stage up into the header.
    const k = smooth(span(y, 0.03, 0.46))
    const x0 = (w - geo.nameW) / 2
    const s = lerp(1, geo.word.k, k)
    // On a phone the header only has room for the mark. There the name stays where it is and goes out.
    if (geo.word.fade) {
      el.name.style.transform = `translate(${x0}px, ${geo.nameY}px)`
      el.name.style.opacity = 1 - span(y, 0.05, 0.3)
    } else el.name.style.transform = `translate(${lerp(x0, geo.word.x, k)}px, ${lerp(geo.nameY, geo.word.y, k)}px) scale(${s})`
    const home = k >= 1
    if (home !== last.home || force) { el.name.style.visibility = home ? 'hidden' : ''; document.documentElement.classList.toggle('name-home', home); last.home = home }

    // The deck covers him, he is gone, and the photograph hangs in his place.
    deck.pace = drift.pace
    if (calm) deck.jump(y < 0.55 ? 0 : 3)
    else deck.goal = story(y, deck.flat)
    const s3 = deck.story
    const beat = s3 < 1.7 ? 0 : s3 < 1.99 || (y < 0.76 && s3 < 2.01) ? 1 : s3 < 2.1 ? 2 : 3
    if (beat !== last.beat) { stage.dataset.beat = beat; last.beat = beat }
    if (deck.here !== last.here) { stage.toggleAttribute('data-here', deck.here); last.here = deck.here }
    // On a phone the first words stand where the deck is. They come back once it has left.
    const busy = geo.mobile && s3 > 0.5
    if (busy !== last.busy) { stage.toggleAttribute('data-busy', busy); last.busy = busy }
    // Whoever stops here should not wonder whether that was all.
    const now = performance.now()
    if (Math.abs(y - rested.y) > 0.004) rested = { y, at: now }
    if (settled && now - rested.at > 140) { const next = settled; settled = null; next() }
    const patience = zone === 'film' ? (cut === 'whole' ? Infinity : 5000) : zone === 'pick' ? (phase !== 'done' ? Infinity : theirs ? -1 : 4500) : beat ? 2400 : Infinity
    const wait = now - rested.at > patience
    if (wait !== last.wait) hint(wait)
    const q = smooth(span(s3, 2.04, 2.7))
    if (q !== last.q || force) {
      last.q = q
      const p = geo.print
      el.print.style.translate = q >= 1 ? '' : `${(p.x * (1 - q)).toFixed(1)}px ${(p.y * (1 - q)).toFixed(1)}px`
      el.print.style.scale = q >= 1 ? '' : lerp(p.k, 1, q).toFixed(4)
      el.print.style.rotate = q >= 1 ? '' : `${lerp(2, -4, q).toFixed(2)}deg`
    }
    // While a card is in the visitor's hand the light floods the whole stage.
    const wide = zone === 'pick' && (phase === 'held' || phase === 'sign') ? 1 : 0
    flood = calm ? wide : lerp(flood, wide, 0.11)
    if (Math.abs(flood - wide) < 0.002) flood = wide
    let r = geo.disc
    let cy = lerp(geo.discY, geo.pickY, smooth(clamp(s3 - 2)))
    if (deck.flat) {
      // Without the 3D deck the light closes on him instead, and opens on an empty stage.
      const shut = 1 - Math.pow(1 - clamp(s3), 1.5)
      const rHim = lerp(geo.reach, 0, Math.pow(shut, 0.72))
      if (s3 < 1) cy = lerp(geo.discY, geo.eyesY, smooth(clamp(s3 * 1.25)))
      r = s3 < 1 ? Math.min(geo.disc, rHim) : geo.disc * smooth(clamp(s3 - 1))
      el.him.style.clipPath = s3 > 0 ? `circle(${rHim.toFixed(1)}px at 50% ${cy.toFixed(1)}px)` : ''
    }
    r = lerp(r, geo.reach * 1.06, flood)
    const tone = flood > 0.72 ? 'black' : 'white'
    if (tone !== stage.dataset.nav) { stage.dataset.nav = tone; dispatchEvent(new Event('tone')) }
    el.disc.style.transform = `translate(${-ptrX() * 10}px, ${cy - geo.discY}px) scale(${Math.max(0.0001, r / geo.disc)})`
    // He stands still while the cards look for their place on him.
    deck.shift = ptrX() * 9 * (1 - clamp(s3 * 4))
    el.img.style.setProperty('--px', `${deck.shift}px`)

    if (deck.reach >= 0.98 && zone === 'pick') deck.turnOver()
    const z = y >= AT.film ? 'film' : y >= (calm ? 0.55 : PICK) && (s3 > 2.45 || zone === 'pick') ? 'pick' : 'hero'
    if (z !== zone) change(z)
    const blue = zone !== 'film' && tone === 'white'
    if (blue !== last.blue) { document.documentElement.classList.toggle('on-blue', blue); last.blue = blue }
  }
  const ptrX = () => (deck.pointer ? deck.pointer.x : 0)

  // One booking button. It starts on the poster and flies up into the header as the page moves.
  const book = $('.nav-book')
  function dock(on, move) {
    document.documentElement.classList.toggle('is-docked', on)
    gsap.killTweensOf(book)
    gsap.set(book, { clearProps: 'transform' })
    if (!on || !move || calm) return
    const from = $$('.hero-do .btn', stage).find((n) => n.offsetWidth)
    if (!from) return
    const a = from.getBoundingClientRect(), b = book.getBoundingClientRect()
    gsap.fromTo(book, { x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2, scale: a.height / b.height }, { x: 0, y: 0, scale: 1, duration: 0.6, ease: 'power3.inOut', clearProps: 'transform' })
  }

  function change(z) {
    const from = zone
    setZone(z)
    if (z === 'film') {
      deck.jump(3)
      if (phase === 'held' || phase === 'sign') keep()
      deck.dropHeld()
      if (trick.card) trick.set({ planted: true })
      setPhase(trick.card ? 'back' : 'idle')
      deck.setMode('wall')
      play()
    } else if (from === 'film') {
      el.film.classList.remove('is-on')
      stage.removeAttribute('data-rolling')
      clearTimeout(roll)
      el.video.pause()
      deck.start()
      deck.setMode('scroll')
    } else if (z === 'hero' && phase !== 'idle' && phase !== 'back') {
      // Scrolled away in the middle of the trick: the card counts as returned.
      if (phase === 'held' || phase === 'sign') keep()
      deck.dropHeld()
      if (trick.card) trick.set({ planted: true })
      deck.setMode('scroll')
      setPhase('back')
    }
    if (z === 'pick') { words(); setTimeout(() => { if (zone === 'pick') loadFilm() }, 400) }
    clearTimeout(idle)
    if (z === 'pick' && phase === 'idle' && !touch) idle = setTimeout(() => { line.textContent = 'Take your time.' }, 8000)
  }

  // ---------- the pick ----------
  let pen = null
  const info = () => cardInfo(deck.chosen.face)

  // What he says depends on what has happened so far.
  const note = $('[data-sign-note]', stage)
  const line2 = $('[data-bury]', stage)
  function words() {
    const [h, p] = trick.solved
      ? ['Once more?', 'This time, let someone else pick.']
      : ['Not here.', 'I’ll find it further down.']
    $('[data-back-h]', stage).textContent = h
    $('[data-back-p]', stage).textContent = p
  }
  let swaps = 0

  function take(slot) {
    if (phase !== 'idle' || zone !== 'pick') return
    const face = deck.take(slot)
    if (face == null) return
    clearTimeout(idle)
    pen?.destroy()
    pen = null
    setPhase('held')
    note.textContent = swaps ? 'Now nobody can say I made you take it. Sign it, so there’s only one like it.' : 'Sign it, so there’s only one like it. A scribble will do.'
    // Only a screen reader hears the name, and can find it again on the card. He never asks for it.
    el.pad.setAttribute('aria-label', `Your card, ${info().spoken}. Sign it with your mouse or finger, or just give it back.`)
    say(`You are holding ${info().spoken}. Only you can hear this. Sign it if you like, then give it back.`)
  }

  function placePad() {
    const r = deck.heldRect()
    for (const n of [el.pad, el.hint]) Object.assign(n.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` })
  }

  function sign() {
    if (phase !== 'held') return
    setPhase('sign')
    deck.still = true
    el.pad.width = small ? 640 : 820
    el.pad.height = Math.round(el.pad.width / (63 / 88))
    pen?.destroy()
    pen = new Ink(el.pad, { onStart: () => { stage.dataset.inked = '' } })
    delete stage.dataset.inked
    if (idleFocus()) $('[data-give]', stage).focus({ preventScroll: true })
    arrived = performance.now()
  }

  const keep = () => trick.set({ face: deck.chosen.face, ink: pen?.toData() ?? null })

  // The buttons appear where a finger may just have tapped the fan. A second tap is not an answer yet.
  let arrived = 0
  const hasty = (e) => !!e?.detail && performance.now() - arrived < 350
  let keys = false              // given back without a pointer: a keyboard or a screen reader
  async function give(e) {
    if (phase !== 'sign' || hasty(e)) return
    if (e) keys = e.detail === 0
    keep()
    line2.textContent = trick.signed ? 'Somewhere in here is the card you signed.' : 'Somewhere in here is your card.'
    setPhase('bury')
    const ink = await inkImage()
    deck.paintFace(trick.face, ink)
    deck.putBack()
    pen?.destroy()
    pen = null
    if (!rest(line2)) say(line2.textContent)      // the one or the other, or it is read twice
  }

  // The button they pressed is gone, so someone on a keyboard is put where the trick goes on.
  const idleFocus = () => { const a = document.activeElement; return !a || a === document.body || stage.contains(a) }
  const rest = (node) => { if (idleFocus()) { node.tabIndex = -1; node.focus({ preventScroll: true }) } return document.activeElement === node }

  // A change of mind. A real magician offers it, because it proves the choice was free.
  function swap(e) {
    if (phase !== 'sign' || hasty(e)) return
    pen?.destroy()
    pen = null
    swaps++
    delete stage.dataset.inked
    deck.swap()
    setPhase('idle')
    el.hit.focus({ preventScroll: true })
  }

  function again() {
    swaps = 0
    trick.clear()
    deck.reset()
    deck.setMode('scroll')
    setPhase('idle')
    delete stage.dataset.inked
    el.hit.focus({ preventScroll: true })
  }

  deck.on('ready', sign)
  // Everyone is watching the cards fly. This is when theirs takes its place in the photograph.
  deck.on('burst', () => { setPhase('burst'); trick.set({ planted: true }) })
  deck.on('mode', (m) => {
    if (m !== 'done') return
    setPhase('done')
    rest($('.on-done h2', stage))
    say('The whole deck is gone. I’ll find your card before you reach the end of this page.')
    carryOn()
  })

  // Then the show goes on by itself: the full stop drops out of the sentence and the page goes
  // after it. Whoever scrolls on gets the same, only sooner. Scrolling back, a tap or another key
  // stops it: the page is theirs again, and "Keep scrolling." stays there until they do.
  // Someone on a keyboard may be listening to the sentence, so for them it waits from the start.
  const stop = $('.stop', stage), menu = $('#menu')
  function carryOn() {
    quit()
    gsap.set(stop, { clearProps: 'all' })
    theirs = calm
    if (calm) return
    const fall = geo.h - (stop.getBoundingClientRect().top - stage.getBoundingClientRect().top) + 20
    const under = () => !!lenis?.isLocked       // the glide is on its way
    const glide = (duration, easing) => goTo($('#film'), { duration, easing, lock: true, done: () => quit() })
    const show = gsap.timeline({ delay: 3, paused: keys })
      .to(stop, { y: -geo.disc * 0.045, duration: 0.2, ease: 'power2.out' })
      .to(stop, { y: fall, rotation: 50, duration: 0.72, ease: 'power2.in' })
      .call(() => { document.hidden || fingers ? leave() : glide(2.1, (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)) }, null, '-=0.16')

    // Nothing on the screen moves while the page goes there, so the sooner the film begins, the better.
    function follow() {
      if (under() || !menu.hidden) return
      if (phase !== 'done') return quit()
      show.kill()
      gsap.to(stop, { y: fall, rotation: 50, duration: 0.6, ease: 'power2.in' })
      glide(1.3, (t) => 1 - (1 - t) ** 3)
    }
    function leave() {
      const moving = under()
      if (moving) hold()
      if (phase !== 'done') return quit()
      if (theirs && !moving) return
      show.kill()
      gsap.to(stop, { y: 0, rotation: 0, duration: 0.45, ease: 'back.out(1.4)' })
      theirs = true
      hint(true)                                // now, not with the next frame: Tab is already looking for it
    }

    let from = y, turned = performance.now(), fresh = false
    const on = {
      wheel(e) {
        // The last of a scroll that began during the shuffle is not an answer to "Gone."
        const now = performance.now()
        fresh ||= now - turned > 200
        turned = now
        if (fresh && e.deltaY && !e.ctrlKey) e.deltaY > 0 ? follow() : leave()
      },
      // A swipe is left to finish first. Then it is clear where they were going.
      touchstart() { settled = null; from = y; leave() },
      touchend() { settled = () => { if (y > from + 0.012) follow() } },
      touchcancel() { on.touchend() },
      pointerdown(e) { if (e.pointerType !== 'touch') leave() },
      keydown(e) {
        if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Shift' || !menu.hidden) return
        const onwards = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && !e.target.closest?.('button'))
        if (!onwards) return leave()
        e.preventDefault()
        follow()
      },
    }
    for (const k in on) addEventListener(k, on[k], { passive: k !== 'keydown' })
    if (keys) { theirs = true; hint(true) }
    quit = () => {
      if (under()) return                       // they can still stop it on the last stretch
      show.kill()
      settled = null
      for (const k in on) removeEventListener(k, on[k])
      quit = () => {}
    }
  }

  const local = (e) => { const s = stage.getBoundingClientRect(); return [e.clientX - s.left, e.clientY - s.top] }
  const open = () => zone === 'pick' && phase === 'idle'
  el.hit.addEventListener('pointermove', (e) => { if (open()) { deck.hover = deck.slotAt(...local(e)); el.hit.style.cursor = deck.hover < 0 ? 'default' : 'pointer' } })
  el.hit.addEventListener('pointerleave', () => { if (open()) deck.hover = -1 })
  el.hit.addEventListener('pointercancel', () => { deck.hover = -1 })
  el.hit.addEventListener('click', (e) => { if (!open()) return; const s = deck.slotAt(...local(e)); if (s >= 0) take(s) })
  // With a finger: slide along the fan, let go to take the card that sticks out. Up and down still scrolls.
  let slide = null
  el.hit.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && open()) { slide = { x: e.clientX, on: false }; deck.hover = deck.slotAt(...local(e)) } })
  el.hit.addEventListener('pointermove', (e) => { if (slide && open()) { if (Math.abs(e.clientX - slide.x) > 9) slide.on = true; if (slide.on) deck.hover = deck.slotAt(...local(e), true) } })
  el.hit.addEventListener('pointerup', () => { const s = slide; slide = null; if (s?.on && open() && deck.hover >= 0) take(deck.hover) })
  el.hit.addEventListener('pointercancel', () => { slide = null })
  // Arrow keys walk along the fan, Enter takes the card that sticks out.
  let key = 25
  const tell = () => { el.hit.setAttribute('aria-valuenow', key + 1); el.hit.setAttribute('aria-valuetext', `Card ${key + 1} of ${deck.N}, face down`) }
  el.hit.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 8, PageDown: -8 }[e.key]
    if (step) { e.preventDefault(); key = clamp(key + step, 0, deck.N - 1); deck.hover = key; tell() }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); take(deck.hover >= 0 ? deck.hover : key) }
  })
  el.hit.addEventListener('focus', () => { if (el.hit.matches(':focus-visible') && open()) { deck.hover = key; tell() } })
  el.hit.addEventListener('blur', () => { deck.hover = -1 })
  $$('[data-take]', stage).forEach((b) => b.addEventListener('click', () => take(Math.floor(6 + Math.random() * (deck.N - 12)))))
  $$('[data-give]', stage).forEach((b) => b.addEventListener('click', give))
  $('[data-swap]', stage).addEventListener('click', swap)
  $$('[data-again]', stage).forEach((b) => b.addEventListener('click', again))
  $$('[data-clear]', stage).forEach((b) => b.addEventListener('click', () => { pen?.clear(); delete stage.dataset.inked }))

  // ---------- the film ----------
  // By itself it plays a short silent loop: his guests, no words, and none of the flicker cuts of
  // the full film, which are quicker than is safe for something nobody asked to see.
  // The button plays the whole film with sound.
  // The small button stops whichever of the two is running, and it stays stopped until they say so.
  let filmReady = false
  let held = false
  let cut = ''
  let roll = 0
  const files = () => {
    const d = el.video.dataset
    return phone() ? { src: d.loopPhone, poster: calm ? d.stillPhone : d.posterPhone } : { src: d.loop, poster: calm ? d.still : d.poster }
  }
  function cutTo(next) {
    const v = el.video, whole = next === 'whole'
    if (next === cut) return
    cut = next
    v.loop = !whole
    if (whole) v.removeAttribute('poster')
    else v.poster = files().poster
    v.src = whole ? v.dataset.film : files().src
    frame()
  }
  // Whoever asked for the film gets all of it, also where the screen has another shape.
  const frame = () => el.film.classList.toggle('is-whole', cut === 'whole' && !!geo.w && (geo.wide < 1.5 || geo.wide > 2.1))
  // The phone was turned: the other cut fits now.
  let upright = phone()
  function fitCut() {
    frame()
    if (phone() === upright) return
    upright = phone()
    if (cut !== 'loop') return
    cut = ''
    cutTo('loop')
    if (zone === 'film' && visible) go()
  }
  function loadFilm() {
    if (cut) return
    el.video.preload = calm ? 'none' : 'auto'
    cutTo('loop')
    if (!calm) el.video.load()
  }
  if (gl) {
    const poster = new Image()
    poster.onload = () => { if (!filmReady) deck.setFilm(poster) }
    poster.src = files().poster
  }
  const start = () => el.video.play().catch(() => { label() /* autoplay refused: the poster stays and the buttons start it */ })
  const go = () => { if (!calm && !held) start() }      // by itself, not because they pressed something
  function play() {
    loadFilm()
    clearTimeout(roll)
    if (calm) return
    if (cut === 'whole') { go(); return }
    // The cards turn over on the round light the loop opens with. Then it runs.
    el.video.currentTime = 0
    roll = setTimeout(() => { if (zone === 'film' && visible) go() }, gl ? 1500 : 0)
  }
  // Back to the quiet loop, once the film is over or has been silenced.
  function hush() {
    el.video.muted = true
    cutTo('loop')
    if (calm) { el.video.load(); label() } else go()
  }
  el.video.addEventListener('playing', () => { if (gl && !filmReady) { filmReady = true; deck.setFilm(el.video) } })
  deck.on('film', () => { if (zone === 'film') { el.film.classList.add('is-on'); stage.setAttribute('data-rolling', ''); setTimeout(() => { if (zone === 'film') deck.stop() }, 400) } })
  el.sound.addEventListener('click', () => {
    if (cut === 'whole' && !el.video.paused) { hush(); return }
    clearTimeout(roll)
    held = false
    cutTo('whole')
    el.video.muted = false
    start()
    label()
  })
  el.halt.addEventListener('click', () => {
    clearTimeout(roll)
    held = !el.video.paused
    held ? el.video.pause() : start()
  })
  function label() {
    const on = !el.video.paused
    el.sound.textContent = cut === 'whole' && on ? 'Turn the sound off' : 'Play with sound'
    el.halt.hidden = calm && cut !== 'whole'      // nothing runs by itself there
    el.halt.classList.toggle('is-paused', !on)
    el.halt.setAttribute('aria-label', on ? 'Pause the film' : 'Play the film')
  }
  label()
  for (const e of ['play', 'pause', 'volumechange']) el.video.addEventListener(e, label)
  el.video.addEventListener('ended', hush)

  // ---------- run ----------
  let visible = true
  onScreen(root, (on) => {
    visible = on
    // The deck rests once the film has taken over, and only then.
    if (on && !el.film.classList.contains('is-on')) deck.start()
    if (!on) { deck.stop(); clearTimeout(roll); el.video.pause() } else if (zone === 'film' && !calm) el.film.classList.contains('is-on') ? go() : play()
  })
  gsap.ticker.add(() => { if (visible) paint() })
  // Back from another site, and the browser kept the page: the film goes on.
  addEventListener('pageshow', (e) => { if (e.persisted && visible && zone === 'film') go() })
  if (!touch) {
    addEventListener('pointermove', (e) => {
      if (deck.pointer) { deck.pointer.tx = (e.clientX / innerWidth) * 2 - 1; deck.pointer.ty = (e.clientY / innerHeight) * 2 - 1 }
      ptr.x = e.clientX
      ptr.on = !calm && e.clientY > innerHeight * 0.45
    }, { passive: true })
    document.documentElement.addEventListener('pointerleave', () => { ptr.on = false })
  }
  let rw = innerWidth, rh = innerHeight, timer
  addEventListener('resize', () => {
    // Phone browsers resize when the address bar hides. Only a real change matters.
    if (handheld && innerWidth === rw && Math.abs(innerHeight - rh) < 140) return
    rw = innerWidth; rh = innerHeight
    clearTimeout(timer)
    timer = setTimeout(layout, 80)
  })
  trick.on(words)
  words()
  // With reduced motion the big sentences are skipped, so the caption says it all.
  if (calm) $('.plant figcaption', stage).textContent = 'Taken before you got here. The card over my open palm is out of focus.'

  return {
    deck, layout,
    /** Called by the opening once the light is on. */
    open(instant) {
      if (instant || calm) { opened = 1; spread(); if (zone !== 'film') deck.setMode('scroll'); paint(true); deck.jump(calm ? undefined : story(y, deck.flat)); deck.start(); paint(true); return }
      deck.start()
      deck.setMode('open')
      stir()
      setTimeout(() => { stir(); if (deck.mode === 'open') deck.setMode('scroll') }, 1500)
      gsap.fromTo(letters, { yPercent: 130 }, { yPercent: 0, duration: 0.85, ease: 'expo.out', stagger: { each: 0.045, from: 'center' } })
      gsap.to({ v: 0 }, { v: 1, duration: 1.15, delay: 0.12, ease: 'expo.inOut', onUpdate() { opened = this.targets()[0].v; spread() } })
    },
    get zone() { return zone },
    get phase() { return phase },
  }
}
