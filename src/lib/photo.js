// The photograph with the visitor's card in it. The finale, the small print, the one in the
// header and the picture they can keep all come from here.
//
// A card dropped into a photograph looks pasted unless the photograph agrees with it. So the
// paper takes its light from the cards that were really there (pink from the left, violet from
// the right), it is bent a little and has the picture's own grain. And it obeys the lens: in this
// picture sharpness is a matter of distance. The card hangs between his face, which is sharp, and
// his thumb, which is not, so it is a touch softer than his face.
import { RATIO } from './cards.js'
import { disc } from './disc.js'

export const PHOTO = { w: 2000, h: 3000 }
/** Corners in photograph pixels: top left, top right, bottom right, bottom left. */
export const FLOAT = [[1256, 1587], [1498, 1950], [1096, 2562], [1014, 2166]]   // out of focus, nearer to us
export const REST = [[1101, 1732], [1436, 1835], [1358, 2346], [1004, 2269]]     // further back, just behind his thumb
/** How far out of focus a card hangs there, in photograph pixels: once it can be read, and before. */
export const SOFT = { found: 4.5, air: 30 }
/** Where the cut-out of his hand belongs. */
export const HAND = { x: 880, y: 2120, w: 640, h: 540 }

/** The bitmap of a printed card, with room around it for the bend. */
export const PRINT = { w: 680, h: Math.round(680 / RATIO), pad: 40 }

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v) }
/** Making a picture takes many steps. Between them the page gets to draw its next frame. */
const breathe = () => new Promise((r) => setTimeout(r))

// ---------- light ----------
// White paper as the camera saw it at the four corners.
const LIT = { tl: [190, 130, 204], tr: [134, 92, 212], bl: [176, 117, 170], br: [142, 88, 196] }

/** Paint a small map of colours and let the browser smooth it to size. */
function glow(fn, w = 34, h = 48) {
  const c = sheet(w, h), x = c.getContext('2d'), d = x.createImageData(w, h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const [r, g, b, a = 255] = fn((i + 0.5) / w, (j + 0.5) / h), k = (j * w + i) * 4
    d.data[k] = r; d.data[k + 1] = g; d.data[k + 2] = b; d.data[k + 3] = a
  }
  x.putImageData(d, 0, 0)
  return c
}
const paperLight = (u, v) => {
  const s = ease(u), t = ease(v)
  // A bent sheet turns towards the light on one side and away from it on the other.
  // Paper is never perfectly flat either: a broad sheen runs across it, and it falls off towards the hand.
  const sheen = 0.055 * Math.sin(u * 4.1 + v * 2.3 + 0.7) + 0.03 * Math.sin(u * 2.2 - v * 6.4 + 1.9)
  const turn = 1.03 - 0.16 * (u * 0.8 + (1 - v) * 0.2) - 0.05 * Math.cos((u - 0.3) * 5) + sheen - 0.1 * ease((v - 0.62) / 0.38)
  return [0, 1, 2].map((n) => Math.min(255, mix(mix(LIT.tl[n], LIT.tr[n], s), mix(LIT.bl[n], LIT.br[n], s), t) * turn))
}
// The coating shines a little, even over black ink: most where the pink lamp grazes it, violet further off.
const shine = (u, v) => {
  const d = (u - 0.16) * 0.9 + (v - 0.42) * 0.34, k = Math.exp(-(d * d) / 0.09)
  return [13 + 12 * k, 9 + 6 * k, 19 + 7 * k]
}

let grain = null
function noise() {
  if (grain) return grain
  const n = 256, c = sheet(n, n), x = c.getContext('2d'), d = x.createImageData(n, n)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const v = Float32Array.from({ length: n * n }, () => rnd() + rnd() + rnd() - 1.5)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    // Neighbours share a little, as they do in the photograph.
    const e = v[j * n + i] + 0.45 * (v[j * n + ((i + 1) % n)] + v[((j + 1) % n) * n + i])
    const g = 128 + e * 4, k = (j * n + i) * 4
    d.data[k] = d.data[k + 1] = d.data[k + 2] = g; d.data[k + 3] = 255
  }
  x.putImageData(d, 0, 0)
  return (grain = c)
}

// ---------- shape ----------
/** Draws img through place(u, v), cell by cell. Cells overlap by a hair so no seam shows. */
function mesh(x, img, sx, sy, sw, sh, place, nx, ny) {
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u0 = i / nx, v0 = j / ny, u1 = (i + 1) / nx, v1 = (j + 1) / ny
    const a = place(u0, v0), b = place(u1, v0), c = place(u0, v1), d = place(u1, v1)
    const cw = sw / nx, ch = sh / ny, o = 0.75
    const ex = [(b[0] - a[0] + d[0] - c[0]) / 2 / cw, (b[1] - a[1] + d[1] - c[1]) / 2 / cw]
    const ey = [(c[0] - a[0] + d[0] - b[0]) / 2 / ch, (c[1] - a[1] + d[1] - b[1]) / 2 / ch]
    const mx = (a[0] + b[0] + c[0] + d[0]) / 4, my = (a[1] + b[1] + c[1] + d[1]) / 4
    x.setTransform(ex[0], ex[1], ey[0], ey[1], mx, my)
    const l = i ? o : 0, t = j ? o : 0, r = i < nx - 1 ? o : 0, m = j < ny - 1 ? o : 0
    x.drawImage(img, sx + i * cw - l, sy + j * ch - t, cw + l + r, ch + t + m, -cw / 2 - l, -ch / 2 - t, cw + l + r, ch + t + m)
  }
  x.setTransform(1, 0, 0, 1, 0, 0)
}

/** The way back: which point of the unit square a point of the picture shows. */
function unpin([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dy1 = y1 - y2, dx2 = x3 - x2, dy2 = y3 - y2
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3
  const A = e - y0 * k, B = x0 * k - b, C = b * y0 - x0 * e
  const D = y0 * g - d, E = a - x0 * g, F = x0 * d - a * y0
  const G = d * k - e * g, H = b * g - a * k, I = a * e - b * d
  return (x, y) => { const w = G * x + H * y + I; return [(A * x + B * y + C) / w, (D * x + E * y + F) / w] }
}

/** Lays a card into four points of a picture, point by point. Cut into tiles, its soft edge would show the cuts. */
function lay(x, card, quad) {
  const { width: W, height: H } = x.canvas, sw = card.width, sh = card.height
  const from = card.getContext('2d').getImageData(0, 0, sw, sh).data, out = x.createImageData(W, H), p = out.data
  const back = unpin(quad), zoom = sw / (PRINT.w + PRINT.pad * 2)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [u, v] = back(i + 0.5, j + 0.5)
    const fx = (u * PRINT.w + PRINT.pad) * zoom - 0.5, fy = (v * PRINT.h + PRINT.pad) * zoom - 0.5
    if (!(fx >= 0 && fy >= 0 && fx < sw - 1 && fy < sh - 1)) continue
    const x0 = fx | 0, y0 = fy | 0, dx = fx - x0, dy = fy - y0, s = (y0 * sw + x0) * 4, t = s + sw * 4
    const a = from[s + 3] * (1 - dx) * (1 - dy), b = from[s + 7] * dx * (1 - dy), c = from[t + 3] * (1 - dx) * dy, d = from[t + 7] * dx * dy
    const all = a + b + c + d, o = (j * W + i) * 4
    if (all < 0.5) continue
    for (let m = 0; m < 3; m++) p[o + m] = (from[s + m] * a + from[s + 4 + m] * b + from[t + m] * c + from[t + 4 + m] * d) / all
    p[o + 3] = all
  }
  x.putImageData(out, 0, 0)
}

const SHINE = '#6c78e6'
/** Their blue marker without the white line that keeps it readable while they sign. */
function marker(ink, w, h) {
  const c = sheet(w / 2, h / 2), x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(ink, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) {
    p[i + 3] = p[i + 3] * Math.max(0, Math.min(1, (235 - p[i]) / 170))
    p[i] = 16; p[i + 1] = 8; p[i + 2] = 112
  }
  x.putImageData(d, 0, 0)
  // A real marker is broader than the line on a screen, and it has to survive the lens.
  const o = sheet(w, h), y = o.getContext('2d'), r = w * 0.0062
  for (let i = 0; i < 8; i++) y.drawImage(c, Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r, w, h)
  return o
}

/** Signs a printed card. On paper the marker is dark, across the print it shines, or half a name would be lost on an ace. */
function sign(x, ink, w, h) {
  const m = marker(ink, w, h), over = sheet(w, h), o = over.getContext('2d')
  // The card turned inside out: paper goes black and the print lights up.
  o.fillStyle = '#fff'; o.fillRect(0, 0, w, h)
  o.globalCompositeOperation = 'difference'; o.drawImage(x.canvas, 0, 0)
  o.globalCompositeOperation = 'multiply'; o.fillStyle = SHINE; o.fillRect(0, 0, w, h)
  o.globalCompositeOperation = 'destination-in'; o.drawImage(m, 0, 0)
  x.globalCompositeOperation = 'multiply'; x.drawImage(m, 0, 0)
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.42; x.drawImage(m, 0, 0); x.globalAlpha = 1
  x.globalCompositeOperation = 'screen'; x.drawImage(over, 0, 0)
  x.globalCompositeOperation = 'source-over'
}

// Out of focus is a lot of arithmetic, see disc.js. A worker does it, one picture after the other.
// Where a browser has none, the page does it itself.
let helper = null
const queue = []
function blurred(img, r) {
  const { data: p, width: w, height: h } = img
  if (helper === null) {
    try {
      helper = new Worker(new URL('./lens.worker.js', import.meta.url), { type: 'module' })
      helper.onmessage = ({ data }) => queue.shift().done(data)
      helper.onerror = () => { helper = false; for (const job of queue.splice(0)) job.done(job.here()) }
    } catch { helper = false }
  }
  const here = () => disc(p, w, h, r)
  if (!helper) return Promise.resolve(here())
  return new Promise((done) => { queue.push({ done, here }); helper.postMessage({ p, w, h, r }) })
}
/** Puts a whole canvas out of focus. r is the radius in its pixels. */
async function defocus(c, r) {
  if (r < 0.6) return c
  const k = r > 5 ? 0.5 : 1, w = Math.round(c.width * k), h = Math.round(c.height * k)
  const t = sheet(w, h), x = t.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(c, 0, 0, w, h)
  x.putImageData(new ImageData(await blurred(x.getImageData(0, 0, w, h), r * k), w, h), 0, 0)
  const y = c.getContext('2d')
  y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; y.globalCompositeOperation = 'copy'
  y.imageSmoothingQuality = 'high'
  y.drawImage(t, 0, 0, c.width, c.height)
  y.globalCompositeOperation = 'source-over'
  return c
}

/**
 * A flat drawing of a card becomes the card in the photograph.
 * flat: canvas with the printed face. ink: the signature or null.
 */
export async function printCard(flat, ink) {
  const { w, h, pad } = PRINT
  const c = sheet(w, h), x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  x.beginPath(); x.roundRect(0, 0, w, h, w * 0.054); x.clip()
  x.drawImage(flat, 0, 0, w, h)
  if (ink) sign(x, ink, w, h)
  await breathe()
  // No lens draws print as crisply as a computer does.
  const small = sheet(w * 0.66, h * 0.66), z = small.getContext('2d')
  z.imageSmoothingQuality = 'high'
  z.drawImage(c, 0, 0, small.width, small.height)
  x.drawImage(small, 0, 0, w, h)
  x.globalCompositeOperation = 'multiply'; x.drawImage(glow(paperLight), 0, 0, w, h)
  x.globalCompositeOperation = 'screen'; x.drawImage(glow(shine), 0, 0, w, h)
  x.globalCompositeOperation = 'source-over'
  // The cut edge of the paper: here and there it catches the lamp, on the right it falls into shade.
  const rim = x.createLinearGradient(0, h * 0.15, w, h * 0.7)
  rim.addColorStop(0, 'rgba(255,214,240,.12)'); rim.addColorStop(0.2, 'rgba(255,214,240,.42)'); rim.addColorStop(0.45, 'rgba(230,190,250,.08)'); rim.addColorStop(1, 'rgba(24,14,66,.5)')
  x.strokeStyle = rim; x.lineWidth = 3
  x.beginPath(); x.roundRect(0.4, 0.4, w - 0.8, h - 0.8, w * 0.054); x.stroke()

  await breathe()
  const out = sheet(w + pad * 2, h + pad * 2), y = out.getContext('2d')
  y.imageSmoothingQuality = 'high'
  // Bent along a line that runs a little off the upright, the way a card sits between fingers.
  const bow = (u, v) => { const q = (u - 0.5) * 0.94 + (v - 0.5) * 0.34; return 0.3 - q * q * 4 }
  const place = (u, v) => { const z = bow(u, v); return [pad + u * w - z * w * 0.006, pad + v * h - z * w * 0.017] }
  mesh(y, c, 0, 0, w, h, place, 20, 14)
  const px = w / 351                                   // canvas pixels for one pixel of the photograph
  await breathe()
  await defocus(out, SOFT.found * px)
  // The film grain comes last: it belongs to the picture, not to the card.
  const film = sheet(out.width, out.height), q = film.getContext('2d'), s = px * 0.8
  q.scale(s, s); q.fillStyle = q.createPattern(noise(), 'repeat'); q.fillRect(0, 0, out.width / s, out.height / s)
  // Cut back well inside the soft edge, or its grey would show there as a line round the card.
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'
  for (let i = 0; i < 8; i++) q.drawImage(out, 0, 0)
  y.globalCompositeOperation = 'overlay'; y.drawImage(film, 0, 0)
  y.globalCompositeOperation = 'source-over'
  return out
}

/**
 * The same card further out of focus: r in photograph pixels. The softer it is, the fewer pixels
 * it needs. margin is the room around it, in card widths, that the blur spreads into.
 */
export async function soften(card, r) {
  const { w, h, pad } = PRINT, px = w / 351, R = Math.sqrt(r * r - SOFT.found ** 2) * px
  const k = Math.min(1, 9 / R), room = Math.ceil(R * 1.2) + pad
  const c = sheet((w + room * 2) * k, (h + room * 2) * k), x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  let src = card
  while (src.width * 0.5 > card.width * k) { const n = sheet(src.width / 2, src.height / 2), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, n.width, n.height); src = n }
  x.drawImage(src, (room - pad) * k, (room - pad) * k, (w + pad * 2) * k, (h + pad * 2) * k)
  return { canvas: await defocus(c, R * k), margin: room / w }
}

// ---------- picture ----------
/**
 * The whole picture, w pixels wide. card comes from printCard, hand is the cut-out.
 * found: afterwards, when it can be read. Until then it hangs close to the lens, out of focus.
 */
export async function drawPhoto(x, photo, hand, card, left, top, w, found = true) {
  const s = w / PHOTO.w, h = PHOTO.h * s
  x.drawImage(photo, left, top, w, h)
  // Only the part of the picture the card is in.
  const quad = found ? REST : FLOAT, r = found ? 0 : Math.sqrt(SOFT.air ** 2 - SOFT.found ** 2) * s, room = r + 40 * s + 2
  const xs = quad.map((p) => p[0] * s), ys = quad.map((p) => p[1] * s)
  const bx = Math.floor(Math.min(...xs) - room), by = Math.floor(Math.min(...ys) - room)
  const layer = sheet(Math.max(...xs) + room - bx, Math.max(...ys) + room - by), y = layer.getContext('2d')
  y.imageSmoothingQuality = 'high'
  // Shrinking a lot in one step would leave the card jagged.
  let src = card
  while (src.width > 1000 * s * 1.2 && src.width > 60) { const n = sheet(src.width / 2, src.height / 2), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, n.width, n.height); src = n }
  lay(y, src, quad.map(([u, v]) => [u * s - bx, v * s - by]))
  await defocus(layer, r)
  x.drawImage(layer, left + bx, top + by)
  x.drawImage(hand, left + HAND.x * s, top + HAND.y * s, HAND.w * s, HAND.h * s)
}
