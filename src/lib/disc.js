// Out of focus the way a lens does it: every point of light becomes a small even disc, and light
// adds up as light, not as numbers in a file. The inner loops are functions of their own, because
// Safari runs them twenty times faster that way.
const LIGHT = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2)
// Light back to numbers, looked up by its square root: dark tones need the fine steps.
const BACK = Uint8ClampedArray.from({ length: 1025 }, (_, i) => Math.round((i / 1024) ** (2 / 2.2) * 255))

/** The light along one line of the picture so far, from left to right, with room at both ends. */
function gather(p, s, w, sum, o, room) {
  let a = 0, b = 0, c = 0, d = 0
  for (let i = 0; i < w; i++, s += 4) {
    const q = p[s + 3] / 255
    a += LIGHT[p[s]] * q; b += LIGHT[p[s + 1]] * q; c += LIGHT[p[s + 2]] * q; d += q
    o += 4
    sum[o] = a; sum[o + 1] = b; sum[o + 2] = c; sum[o + 3] = d
  }
  for (let i = 0; i < room; i++) { o += 4; sum[o] = a; sum[o + 1] = b; sum[o + 2] = c; sum[o + 3] = d }
  return d
}
/** One line of the disc. Its ends rarely fall between two pixels, so each end takes a part of two. */
function add(line, sum, a, f, b, t) {
  const n = line.length, f1 = 1 - f, t1 = 1 - t
  for (let k = 0; k < n; k++) line[k] += sum[b + k] * t1 + sum[b + k + 4] * t - sum[a + k] * f1 - sum[a + k + 4] * f
}
const tone = (v) => BACK[Math.min(1024, Math.sqrt(Math.max(0, v)) * 1024 + 0.5) | 0]
function write(line, area, p, s) {
  for (let i = 0; i < line.length; i += 4, s += 4) {
    const a = line[i + 3]
    if (a <= 1e-5) { p[s + 3] = 0; continue }
    p[s] = tone(line[i] / a); p[s + 1] = tone(line[i + 1] / a); p[s + 2] = tone(line[i + 2] / a)
    p[s + 3] = Math.min(255, (a / area) * 255)
  }
}

/** p: the pixels of a w by h picture, changed in place. r: the radius of the disc in pixels. */
export function disc(p, w, h, r) {
  const reach = Math.ceil(r), room = reach + 2, step = (w + room * 2 + 1) * 4
  const sum = new Float32Array(step * h), lit = new Uint8Array(h), line = new Float32Array(w * 4)
  for (let y = 0; y < h; y++) lit[y] = gather(p, y * w * 4, w, sum, y * step + room * 4, room) > 0 ? 1 : 0
  let area = 0
  for (let dy = -reach; dy <= reach; dy++) if (dy * dy < r * r) area += 2 * Math.sqrt(r * r - dy * dy)
  for (let y = 0; y < h; y++) {
    line.fill(0)
    for (let dy = -reach; dy <= reach; dy++) {
      const j = y - dy
      if (dy * dy >= r * r || j < 0 || j >= h || !lit[j]) continue
      const q = Math.sqrt(r * r - dy * dy), from = Math.floor(0.5 - q), to = Math.floor(0.5 + q), base = j * step + room * 4
      add(line, sum, base + from * 4, 0.5 - q - from, base + to * 4, 0.5 + q - to)
    }
    write(line, area, p, y * w * 4)
  }
  return p
}
