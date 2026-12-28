// A man made of cards. Works out where the deck has to land so that it covers Caesar from
// his hair to the bottom of the stage, with nothing of him left showing.

// His outline, measured from caesar.webp: the left and right edge at 48 heights, as a share
// of the picture's width.
const LEFT = [.416, .384, .366, .352, .345, .341, .34, .342, .347, .347, .338, .338, .343, .35, .356, .369, .376, .361, .333, .275, .199, .122, .109, .105, .101, .095, .091, .085, .08, .075, .07, .065, .06, .056, .051, .049, .047, .044, .04, .037, .033, .029, .026, .023, .021, .017, .015, .012]
const RIGHT = [.58, .614, .633, .641, .65, .652, .653, .652, .651, .658, .662, .662, .651, .645, .642, .627, .619, .626, .657, .721, .807, .863, .869, .871, .877, .884, .89, .895, .901, .907, .914, .92, .925, .928, .931, .934, .937, .94, .944, .948, .95, .953, .957, .961, .964, .966, .969, .971]
const HAIR = 0.0068

const RATIO = 63 / 88
const TURN = 0.055          // how far a card strays from its neighbours, in radians
const WIDE = 0.86           // the part of a leaning card's width that surely covers
const PITCH = 0.6           // distance between rows, in card heights

/**
 * box: where the picture stands, in stage pixels. w, h: the stage. n: how many cards there are.
 * Returns n places: x, y (stage pixels), rz, height (of the card), row and rise (0 feet, 1 hair).
 */
export function dress(box, w, h, n, rnd) {
  const top = box.y + box.h * HAIR
  const floor = Math.min(h + 2, box.y + box.h)
  const edges = (a, b, cw) => {
    const i0 = Math.max(0, Math.floor(((a - box.y) / box.h) * 48)), i1 = Math.min(47, Math.floor(((b - box.y) / box.h) * 48))
    let l = 1, r = 0
    for (let i = Math.min(i0, 47); i <= Math.max(i1, 0); i++) { l = Math.min(l, LEFT[i]); r = Math.max(r, RIGHT[i]) }
    return [Math.max(box.x + l * box.w - cw * 0.03, -cw * 0.12), Math.min(box.x + r * box.w + cw * 0.03, w + cw * 0.12)]
  }
  const rows = (ch) => {
    const cw = ch * RATIO, sure = cw * WIDE
    const reach = floor - top - ch * 0.82
    const count = Math.max(2, Math.ceil(reach / (ch * PITCH)) + 1)
    const step = reach / (count - 1)
    const list = []
    let above = 0
    for (let r = 0; r < count; r++) {
      const y = top + ch * 0.41 + r * step
      const [l, e] = edges(r ? y - step * 0.56 : top, y + step * 0.56, cw)
      const cols = Math.max(1, Math.ceil((e - l - sure) / (sure * 0.94)) + 1)
      // Cards lie on him like feathers: upright in the middle, leaning out towards the edges,
      // and furthest where his shoulders slope. Neighbours lean alike, so no gap opens.
      const slope = above ? Math.min(1, (e - l - above) / (cw * 2.4)) : 0.3
      const lean = 0.13 + 0.34 * Math.max(0, slope)
      above = e - l
      for (let c = 0; c < cols; c++) {
        const u = cols === 1 ? 0 : (c / (cols - 1)) * 2 - 1
        list.push({ x: cols === 1 ? (l + e) / 2 : l + sure / 2 + ((e - l - sure) * c) / (cols - 1) + u * lean * cw * 0.16, y: y + Math.abs(u) ** 1.6 * lean * ch * 0.16, row: count - 1 - r, col: c, cols, lean: -u * lean })
      }
    }
    return list
  }
  let ch = 40
  let list = rows(ch)
  while (list.length > n && ch < 900) { ch *= 1.012; list = rows(ch) }

  // Cards left over go where the eye looks for a mistake: over the seams near the middle.
  const spare = n - list.length
  for (let i = 0; i < spare; i++) { const a = list[Math.floor(rnd() * list.length)]; list.push({ ...a, x: a.x + (rnd() - 0.5) * ch * 0.4, y: a.y + ch * 0.2, col: a.col + 0.5 }) }
  return list.map((p) => ({
    x: p.x, y: p.y, row: p.row, col: p.col, height: ch,
    rz: p.lean + (rnd() - 0.5) * 2 * TURN,
    rise: Math.min(1, Math.max(0, (floor - p.y) / (floor - top))),
  }))
}
