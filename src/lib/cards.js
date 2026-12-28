// Caesar's own deck. The pips are joined by thin threads and nodes, taken from the
// artwork of his theatre show "Connections". Everything is drawn in code, so a card
// can be rendered at any size: small in the flying deck, large in the visitor's hand.
import { INDEX, COURT } from './glyphs.js'
import { MARK_PATH, MARK_W, MARK_H } from './mark.js'

export const RATIO = 63 / 88
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds']

const RANK_WORDS = {
  A: 'Ace', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven',
  8: 'Eight', 9: 'Nine', 10: 'Ten', J: 'Jack', Q: 'Queen', K: 'King',
}

/** Card index 0 to 51 -> its rank, suit and spoken name. */
export function cardInfo(i) {
  const rank = RANKS[i % 13]
  const suit = SUITS[Math.floor(i / 13)]
  const word = RANK_WORDS[rank]
  return { index: i, rank, suit, name: `${word} of ${suit}`, spoken: `the ${word.toLowerCase()} of ${suit}` }
}

/** Caesar is already holding the queen of diamonds in the photograph at the end. */
export const QUEEN_OF_DIAMONDS = 3 * 13 + 11

const RED = '#d3101e'
const BLACK = '#000000'
const STOCK = '#ffffff'
export const inkFor = (suit) => (suit === 'hearts' || suit === 'diamonds' ? RED : BLACK)

// Suit shapes in a box from -1 to 1, y down.
const SUIT_D = {
  spades: 'M0-1C.16-.62.86-.24.86.3C.86.66.6.84.36.84C.22.84.12.77.07.68C.1.86.18.96.3 1H-.3C-.18.96-.1.86-.07.68C-.12.77-.22.84-.36.84C-.6.84-.86.66-.86.3C-.86-.24-.16-.62 0-1Z',
  hearts: 'M0 .96C-.16.56-.9.2-.9-.36C-.9-.7-.66-.92-.42-.92C-.2-.92-.06-.78 0-.6C.06-.78.2-.92.42-.92C.66-.92.9-.7.9-.36C.9.2.16.56 0 .96Z',
  diamonds: 'M0-1C.16-.62.42-.26.72 0C.42.26.16.62 0 1C-.16.62-.42.26-.72 0C-.42-.26-.16-.62 0-1Z',
  clubs: 'M0-.96C.26-.96.46-.76.46-.52C.46-.38.4-.26.3-.18C.36-.21.42-.22.48-.22C.73-.22.92-.02.92.24C.92.5.73.7.48.7C.3.7.15.6.07.45C.09.72.17.92.3 1H-.3C-.17.92-.09.72-.07.45C-.15.6-.3.7-.48.7C-.73.7-.92.5-.92.24C-.92-.02-.73-.22-.48-.22C-.42-.22-.36-.21-.3-.18C-.4-.26-.46-.38-.46-.52C-.46-.76-.26-.96 0-.96Z',
}
const cache = new Map()
const path = (d) => {
  if (!cache.has(d)) cache.set(d, new Path2D(d))
  return cache.get(d)
}

// Pip positions (x, y from 0 to 1 across the card) and the threads that join them.
const L = 0.3, C = 0.5, R = 0.7
const T = 0.17, B = 0.83
const a = 0.39, b = 0.61
export const PIPS = {
  A: { p: [[C, 0.5]], e: [] },
  2: { p: [[C, T], [C, B]], e: [[0, 1]] },
  3: { p: [[C, T], [C, 0.5], [C, B]], e: [[0, 1], [1, 2]] },
  4: { p: [[L, T], [R, T], [L, B], [R, B]], e: [[0, 1], [1, 3], [3, 2], [2, 0]] },
  5: { p: [[L, T], [R, T], [C, 0.5], [L, B], [R, B]], e: [[0, 2], [1, 2], [2, 3], [2, 4], [0, 1], [3, 4]] },
  6: { p: [[L, T], [R, T], [L, 0.5], [R, 0.5], [L, B], [R, B]], e: [[0, 3], [1, 2], [2, 5], [3, 4], [0, 1], [4, 5]] },
  7: { p: [[L, T], [R, T], [C, 0.335], [L, 0.5], [R, 0.5], [L, B], [R, B]], e: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 6], [5, 6], [3, 4]] },
  8: { p: [[L, T], [R, T], [C, 0.335], [L, 0.5], [R, 0.5], [C, 0.665], [L, B], [R, B]], e: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [5, 6], [5, 7]] },
  9: { p: [[L, T], [R, T], [L, a], [R, a], [C, 0.5], [L, b], [R, b], [L, B], [R, B]], e: [[0, 3], [1, 2], [2, 4], [3, 4], [4, 5], [4, 6], [5, 8], [6, 7]] },
  10: { p: [[L, T], [R, T], [C, 0.28], [L, a], [R, a], [L, b], [R, b], [C, 0.72], [L, B], [R, B]], e: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 6], [4, 5], [5, 7], [6, 7], [7, 8], [7, 9]] },
}
// Court cards borrow a frame of nodes so they can appear in the thread web too.
const COURT_NET = { p: [[C, T], [L, 0.32], [R, 0.32], [C, 0.5], [L, 0.68], [R, 0.68], [C, B]], e: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6]] }
export const pipsFor = (rank) => PIPS[rank] || COURT_NET

export function drawSuit(ctx, suit, x, y, s, flip = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, flip ? -s : s)
  ctx.fill(path(SUIT_D[suit]))
  ctx.restore()
}

function drawGlyph(ctx, glyph, x, y, height) {
  const [x0, y0, x1, y1] = glyph.b
  const k = height / (y1 - y0)
  ctx.save()
  ctx.translate(x - ((x0 + x1) / 2) * k, y - y0 * k)
  ctx.scale(k, k)
  ctx.fill(path(glyph.d))
  ctx.restore()
  return (x1 - x0) * k
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function threads(ctx, w, h, net, ink) {
  ctx.strokeStyle = ink
  ctx.globalAlpha = 0.55
  ctx.lineWidth = Math.max(1, w * 0.0042)
  ctx.beginPath()
  for (const [i, j] of net.e) {
    ctx.moveTo(net.p[i][0] * w, net.p[i][1] * h)
    ctx.lineTo(net.p[j][0] * w, net.p[j][1] * h)
  }
  ctx.stroke()
  ctx.globalAlpha = 1
}

export function corner(ctx, rank, suit, w, h) {
  const g = INDEX[rank]
  const top = h * 0.045
  const gh = h * 0.092
  drawGlyph(ctx, g, w * 0.105, top, gh)
  drawSuit(ctx, suit, w * 0.105, top + gh + h * 0.042, h * 0.03)
}

function court(ctx, rank, suit, w, h) {
  // Half the letter, mirrored through the centre, over a frame of threads and nodes.
  const ink = inkFor(suit)
  const cx = w / 2, cy = h / 2
  const x0 = w * 0.215, x1 = w * 0.785, y0 = h * 0.12, y1 = h * 0.88
  ctx.lineWidth = Math.max(1, w * 0.0042)
  ctx.strokeStyle = ink
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0, y0, x1 - x0, y1 - y0)
  ctx.clip()
  ctx.globalAlpha = 0.55
  const rings = rank === 'K' ? [0.12, 0.2, 0.28, 0.36] : rank === 'Q' ? [0.16, 0.26, 0.36] : [0.2, 0.34]
  for (const r of rings) {
    ctx.beginPath()
    ctx.arc(cx, cy, r * h, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.beginPath()
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2 + Math.PI / 12
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(t) * h, cy + Math.sin(t) * h)
  }
  ctx.stroke()
  ctx.globalAlpha = 1
  for (const turn of [0, Math.PI]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(turn)
    ctx.beginPath()
    ctx.rect(-w, -h, 2 * w, h)
    ctx.clip()
    const g = COURT[rank]
    const gw = g.b[2] - g.b[0], gh = g.b[3] - g.b[1]
    const fit = Math.min(((x1 - x0) * 0.82) / gw, (h * 0.3) / gh)
    ctx.fillStyle = STOCK
    ctx.lineWidth = w * 0.03
    ctx.save()
    ctx.translate(-((g.b[0] + g.b[2]) / 2) * fit, -h * 0.335 - g.b[1] * fit)
    ctx.scale(fit, fit)
    ctx.lineWidth = (w * 0.036) / fit
    ctx.strokeStyle = STOCK
    ctx.lineJoin = 'round'
    ctx.stroke(path(g.d))
    ctx.fillStyle = ink
    ctx.fill(path(g.d))
    ctx.restore()
    ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle = STOCK
  ctx.beginPath()
  ctx.arc(cx, cy, w * 0.092, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = ink
  drawSuit(ctx, suit, cx, cy, w * 0.058)
}

/** Draws a full card face at 0,0. */
export function drawFace(ctx, index, w, h, { rounded = true } = {}) {
  const { rank, suit } = cardInfo(index)
  const ink = inkFor(suit)
  ctx.save()
  if (rounded) roundRect(ctx, 0, 0, w, h, w * 0.052)
  else {
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
  }
  ctx.fillStyle = STOCK
  ctx.fill()
  ctx.clip()
  ctx.fillStyle = ink
  if (rank === 'A') {
    const s = suit === 'spades' ? w * 0.3 : w * 0.24
    if (suit === 'spades') {
      // The ornate ace of spades from his show artwork: outlines inside outlines.
      ctx.save()
      ctx.strokeStyle = ink
      ctx.translate(w / 2, h / 2)
      ctx.scale(s, s)
      ctx.lineWidth = 0.035
      ctx.fill(path(SUIT_D.spades))
      ctx.strokeStyle = STOCK
      ctx.save(); ctx.scale(0.82, 0.82); ctx.translate(0, 0.02); ctx.stroke(path(SUIT_D.spades)); ctx.restore()
      ctx.restore()
      const mh = s * 0.74, mw = (mh * MARK_W) / MARK_H
      ctx.save()
      ctx.translate(w / 2 - mw / 2, h / 2 - mh * 0.36)
      ctx.scale(mw / MARK_W, mh / MARK_H)
      ctx.fillStyle = STOCK
      ctx.fill(path(MARK_PATH), 'evenodd')
      ctx.restore()
    } else drawSuit(ctx, suit, w / 2, h / 2, s)
  } else if (PIPS[rank]) {
    const net = PIPS[rank]
    threads(ctx, w, h, net, ink)
    const s = h * 0.054
    for (const [x, y] of net.p) {
      ctx.fillStyle = STOCK
      ctx.beginPath()
      ctx.arc(x * w, y * h, s * 1.42, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = ink
      drawSuit(ctx, suit, x * w, y * h, s, y > 0.51)
    }
  } else court(ctx, rank, suit, w, h)
  ctx.fillStyle = ink
  corner(ctx, rank, suit, w, h)
  ctx.translate(w, h)
  ctx.rotate(Math.PI)
  corner(ctx, rank, suit, w, h)
  ctx.restore()
}

/** The back: rings that grow out of his C mark, the same line weight all the way to the edge. */
export function drawBack(ctx, w, h, { rounded = true } = {}) {
  ctx.save()
  if (rounded) roundRect(ctx, 0, 0, w, h, w * 0.052)
  else {
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
  }
  ctx.fillStyle = STOCK
  ctx.fill()
  ctx.clip()
  const m = Math.min(w, h * RATIO) * 0.058
  roundRect(ctx, m, m, w - 2 * m, h - 2 * m, Math.min(w, h * RATIO) * 0.024)
  ctx.fillStyle = RED
  ctx.fill()
  ctx.clip()
  const unit = Math.min(w, h * RATIO) * 0.026
  const pitch = unit * (130 / 60)
  ctx.strokeStyle = STOCK
  ctx.lineWidth = unit * 0.62
  for (const s of [1, -1]) {
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(s, s)
    ctx.beginPath()
    ctx.rect(-w, -h, w, 2 * h)
    ctx.clip()
    for (let r = pitch * 3.1; r < Math.max(h, Math.hypot(w, h) / 2 + pitch); r += pitch) {
      ctx.beginPath()
      ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Break the rings with the 45 degree cut of the mark.
  const mh = h * 0.2, mw = (mh * MARK_W) / MARK_H
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.arc(w / 2, h / 2, mh * 0.62, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.translate(w / 2 - mw / 2, h / 2 - mh / 2)
  ctx.scale(mw / MARK_W, mh / MARK_H)
  ctx.fillStyle = STOCK
  ctx.fill(path(MARK_PATH), 'evenodd')
  ctx.restore()
  ctx.restore()
}
