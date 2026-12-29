// Connections. Loose threads across the whole wall draw together until they are two hands
// meeting at the fingertips. The visitor's pointer is one more knot in the web.
import { $, calm, drift, gsap, handheld, lerp, onScreen, phone, smooth, span, touch } from '../app.js'
import { Line } from '../lib/fit.js'
import { send, posts, EMAIL, copyText } from '../lib/send.js'

const COUNT = 88

// Traced from the photograph of the guest and Caesar touching fingertips.
const HANDS = [
  // the guest
  [380, 592], [500, 548], [560, 500], [600, 461], [636, 431], [668, 431], [703, 404], [732, 374], [760, 350],
  [748, 384], [722, 413], [693, 447], [724, 469], [727, 492], [744, 516], [738, 540], [690, 546], [682, 576], [600, 592], [524, 620], [538, 683], [420, 748],
  [628, 470], [655, 500],
  // Caesar
  [800, 384], [832, 407], [862, 440], [892, 480], [932, 531], [1020, 585], [1110, 632],
  [779, 380], [800, 410], [817, 452], [798, 458], [777, 481], [778, 499], [829, 497], [767, 512], [768, 529], [832, 536], [870, 572], [912, 592], [975, 655], [950, 712], [1052, 768],
]
const LINES = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], [1, 19], [4, 22, 23, 16], [11, 23, 13], [22, 18],
  [8, 24, 25, 26, 27, 28, 29, 30], [8, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45], [29, 43], [33, 37], [26, 40], [25, 33],
]
const TOUCH = 8
const BOX = { x: 380, y: 350, w: 730, h: 418 }

export function connections() {
  const root = $('.conn')
  const canvas = $('.conn-web', root)
  const ctx = canvas.getContext('2d')
  const nameBox = $('.conn-name', root)
  const nameLine = $('.conn-line', root)
  const letters = [...nameLine.textContent].map((ch) => { const s = document.createElement('span'); s.textContent = ch; return s })
  nameLine.replaceChildren(...letters)
  const line = new Line(letters)

  // The same scatter on every visit, spread evenly: best of a few random spots.
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const nodes = Array.from({ length: COUNT }, (_, i) => ({ u: 0, v: 0, a: rnd() * 6.28, s: 0.4 + rnd() * 0.8, k: rnd(), i }))
  nodes.forEach((n, i) => {
    let best = -1
    for (let t = 0; t < 14; t++) {
      const u = rnd(), v = 0.03 + rnd() * 0.97      // room to drift, so no thread is cut off at the top
      let d = 9
      for (let j = 0; j < i; j++) d = Math.min(d, Math.hypot(u - nodes[j].u, (v - nodes[j].v) * 0.7))
      if (d > best) { best = d; n.u = u; n.v = v }
    }
  })

  let W = 0, H = 0, dpr = 1, box, hand = [], web = [], text
  function layout() {
    W = root.clientWidth; H = root.clientHeight
    dpr = Math.min(devicePixelRatio || 1, 2, handheld ? Math.max(1, Math.sqrt(1.7e6 / (W * H))) : 2)
    canvas.width = W * dpr; canvas.height = H * dpr
    // On a very wide screen the words keep to a column in the middle. The threads do not.
    const column = $('.conn-in', root), from = column.offsetLeft
    const g = parseFloat(getComputedStyle(column).paddingLeft)
    const size = line.size(column.clientWidth - g * 2, innerHeight * 0.3)
    nameBox.style.fontSize = `${size}px`
    line.set(column.clientWidth - g * 2, size)
    const small = phone() || innerWidth < 960
    const say = $('.conn-say', root)
    const top = nameBox.offsetTop + nameBox.offsetHeight
    text = { x: from + say.offsetLeft - 30, y: say.offsetTop + parseFloat(getComputedStyle(say).paddingTop) - 30, r: from + say.offsetLeft + say.offsetWidth + 30, b: say.offsetTop + say.offsetHeight + 120 }
    const left = small ? g * 0.5 : from + say.offsetLeft + say.offsetWidth + W * 0.035
    // On a phone the drawing sits between the title and the words.
    const gapEnd = say.offsetTop + parseFloat(getComputedStyle(say).paddingTop)
    const bw = small ? W - g : W * 1.02 - left
    const k = Math.max(0.1, Math.min(bw / BOX.w, (small ? gapEnd - top - 24 : H - top - 60) / BOX.h))
    box = { k, x: small ? (W - BOX.w * k) / 2 : left + (bw - BOX.w * k) / 2, y: small ? top + (gapEnd - top - BOX.h * k) / 2 : top + (H - top - BOX.h * k) * 0.42 }
    // Each corner of the drawing is taken by the nearest loose knot.
    nodes.forEach((n) => { n.to = null })
    hand = HANDS.map(([x, y]) => {
      const tx = box.x + (x - BOX.x) * k, ty = box.y + (y - BOX.y) * k
      let pick = null, best = 1e9
      for (const n of nodes) { if (n.to) continue; const d = Math.hypot(n.u * W - tx, n.v * H - ty); if (d < best) { best = d; pick = n } }
      pick.to = { x: tx, y: ty }
      return pick
    })
    // Threads between neighbours, fixed once so they stretch instead of flickering.
    const seen = new Set()
    web = []
    for (const n of nodes) {
      nodes.filter((m) => m !== n).map((m) => [Math.hypot((m.u - n.u) * W, (m.v - n.v) * H), m]).sort((a, b) => a[0] - b[0]).slice(0, 3)
        .forEach(([, m]) => { const id = n.i < m.i ? `${n.i}-${m.i}` : `${m.i}-${n.i}`; if (!seen.has(id)) { seen.add(id); web.push([n, m]) } })
    }
    draw()
  }

  const over = (x, y) => x > text.x && x < text.r && y > text.y && y < text.b
  const mouse = { x: 0, y: 0, on: 0, want: 0 }
  if (!touch && !calm) {
    root.addEventListener('pointermove', (e) => { const b = canvas.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.want = !text || over(mouse.x, mouse.y) ? 0 : 1 })
    root.addEventListener('pointerleave', () => { mouse.want = 0 })
  }

  let ring = 0                 // the light going out from where they touch, in seconds
  function draw() {
    const t = drift.time
    // The hands are whole once they are well in view, and always by the time the chapter fills
    // the screen, which is where the menu link lands.
    const vh = innerHeight
    const end = Math.max(vh * 0.55 - box.y - (BOX.h * box.k) / 2, vh * 0.04)
    const p = calm ? 1 : span(canvas.getBoundingClientRect().top, end + vh * 0.55, end)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    for (const n of nodes) {
      const drift = calm ? 0 : 14 * n.s
      n.x = n.u * W + Math.cos(t * 0.35 * n.s + n.a) * drift
      n.y = n.v * H + Math.sin(t * 0.31 * n.s + n.a * 2) * drift
      if (n.to) { const k = smooth(span(p, n.k * 0.3, 0.7 + n.k * 0.3)); n.x = lerp(n.x, n.to.x, k); n.y = lerp(n.y, n.to.y, k) }
    }
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = ctx.fillStyle = '#000'
    ctx.lineWidth = 1.6
    // Threads let go where they would cross the drawing or the words. All that are equally faint are
    // drawn in one stroke: loose ones, those with one end in the drawing or with both, and by the words.
    const faint = [lerp(0.75, 0.24, p), lerp(0.75, 0.1, p), lerp(0.75, 0, span(p, 0.2, 0.6)), lerp(0.6, 0.06, p)]
    const bundle = [[], [], [], []]
    for (const [a, b] of web) {
      const words = over((a.x + b.x) / 2, (a.y + b.y) / 2) || over(a.x, a.y) || over(b.x, b.y)
      bundle[words ? 3 : (a.to ? 1 : 0) + (b.to ? 1 : 0)].push(a, b)
    }
    bundle.forEach((ends, i) => {
      if (faint[i] < 0.01) return
      ctx.globalAlpha = faint[i]
      ctx.beginPath()
      for (let j = 0; j < ends.length; j += 2) { ctx.moveTo(ends[j].x, ends[j].y); ctx.lineTo(ends[j + 1].x, ends[j + 1].y) }
      ctx.stroke()
    })
    const dots = (list, r) => { ctx.beginPath(); for (const n of list) { ctx.moveTo(n.x + r, n.y); ctx.arc(n.x, n.y, r, 0, 7) } ctx.fill() }
    ctx.globalAlpha = lerp(1, 0.38, p)
    dots(nodes.filter((n) => !n.to && !(p > 0.3 && over(n.x, n.y))), 3.4)

    ctx.strokeStyle = ctx.fillStyle = '#fff'
    ctx.lineWidth = Math.max(2, 2.6 * box.k)
    ctx.globalAlpha = span(p, 0.3, 0.8)
    ctx.beginPath()
    for (const path of LINES) path.forEach((i, j) => (j ? ctx.lineTo(hand[i].x, hand[i].y) : ctx.moveTo(hand[i].x, hand[i].y)))
    ctx.stroke()
    ctx.globalAlpha = 1
    dots(hand, lerp(3.4, 2.6 * box.k + 1, p))
    // Where they touch.
    const spark = calm ? 1 : smooth(span(p, 0.88, 1))
    if (spark > 0) {
      const h = hand[TOUCH]
      ctx.beginPath(); ctx.arc(h.x, h.y, 11 * box.k * spark, 0, 7); ctx.fill()
      if (!calm) {
        const pulse = ring / 2.6
        ctx.globalAlpha = (1 - pulse) * 0.9 * spark; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(h.x, h.y, (11 + pulse * 74) * box.k, 0, 7); ctx.stroke()
        ctx.globalAlpha = 1
      }
    }
    // And one thread to whoever is looking.
    mouse.on = lerp(mouse.on, mouse.want, 0.12)
    if (mouse.on > 0.02) {
      const near = nodes.filter((n) => !over(n.x, n.y)).map((n) => [Math.hypot(n.x - mouse.x, n.y - mouse.y), n]).sort((a, b) => a[0] - b[0]).slice(0, 5)
      ctx.lineWidth = 2
      for (const [, n] of near) { ctx.globalAlpha = mouse.on; ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(lerp(mouse.x, n.x, mouse.on), lerp(mouse.y, n.y, mouse.on)); ctx.stroke() }
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 5 * mouse.on, 0, 7); ctx.fill()
      ctx.globalAlpha = 1
    }
  }

  let seen = false, odd = false
  onScreen(root, (on) => { seen = on; if (on && box) draw() })
  if (!calm) gsap.ticker.add((_, ms) => {
    if (!seen || !box || (!drift.pace && !ring)) return
    // They move so slowly that on a phone or a tablet every other frame is enough.
    if (handheld && (odd = !odd)) { ring += ring && Math.min(ms, 50) / 1000; return }
    // The last ring still goes all the way out. Then everything hangs still.
    ring += Math.min(ms, 50) / 1000
    if (ring >= 2.6 || (!drift.awake && !ring)) ring = 0
    draw()
  })

  // ---------- the waitlist ----------
  const form = $('.wait', root), input = $('input', form), note = $('.note', form), button = $('button', form)
  form.noValidate = true
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = input.value.trim()
    if (!/^\S+@\S+\.\S+$/.test(email)) { note.textContent = email ? 'That email doesn’t look complete. Check it and try again.' : 'I need your email for that.'; input.setAttribute('aria-invalid', 'true'); input.focus(); return }
    input.removeAttribute('aria-invalid')
    const text = `Please tell me first when tickets for Connections go on sale.\n\n${email}`
    button.disabled = posts
    try {
      const { how } = await send({ subject: 'Connections: tell me first', lines: [text], fields: { email, list: 'connections' } })
      if (how === 'posted') { note.textContent = 'You’re on the list. You’ll hear before anyone else.'; form.reset() }
      else {
        note.innerHTML = `Your email app should be open. Press send there and you’re on the list. Nothing opened? <button type="button">Copy the message</button> and send it to ${EMAIL}.`
        $('button', note).addEventListener('click', async (ev) => { ev.target.textContent = (await copyText(text)) ? 'Copied' : 'Copying is blocked here' })
      }
    } catch { note.textContent = `That didn’t go through. Please write to ${EMAIL} instead.` }
    button.disabled = false
  })
  return { layout }
}
