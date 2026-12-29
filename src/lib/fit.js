// Sets a line of type to an exact width by stretching the letters, not by scaling them.
// Science Gothic runs from 50% to 200% width, so a line can open and close like a ribbon
// spread of cards. Advances are measured once per letter at a few widths.
const STOPS = [50, 62, 75, 87, 100, 125, 150, 175, 200]
const PX = 200
const cache = new Map()
let probe

function advances(ch, weight, contrast) {
  const key = `${ch}|${weight}|${contrast}`
  if (cache.has(key)) return cache.get(key)
  if (!probe) {
    probe = document.createElement('span')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = `position:absolute;left:-9999px;top:0;white-space:pre;font-size:${PX}px;letter-spacing:0;visibility:hidden`
    document.body.append(probe)
  }
  probe.style.fontWeight = weight
  probe.style.fontVariationSettings = `'CTRS' ${contrast}`
  // Repeat the letter so rounding does not matter.
  probe.textContent = ch.repeat(10)
  const list = STOPS.map((s) => { probe.style.fontStretch = `${s}%`; return probe.getBoundingClientRect().width / 10 / PX })
  cache.set(key, list)
  return list
}

/** Forget widths that may have been measured before the typeface arrived. */
export const forget = () => cache.clear()

function at(list, w) {
  if (w <= STOPS[0]) return list[0]
  for (let i = 1; i < STOPS.length; i++) {
    if (w <= STOPS[i]) return list[i - 1] + ((list[i] - list[i - 1]) * (w - STOPS[i - 1])) / (STOPS[i] - STOPS[i - 1])
  }
  return list[list.length - 1]
}

export class Line {
  /** @param {HTMLElement[]} letters one element per letter */
  constructor(letters, { track = 0 } = {}) {
    this.els = letters
    this.track = track
    this.measure()
  }

  /** With the weight and the contrast they have on the page: a phone shows sturdier letters. */
  measure() {
    const s = getComputedStyle(this.els[0]), contrast = s.fontVariationSettings.match(/CTRS["']?\s+([\d.]+)/)?.[1] ?? 0
    this.adv = this.els.map((el) => advances(el.textContent, s.fontWeight, contrast))
  }

  total(w, offs) {
    let sum = this.track * (this.els.length - 1)
    for (let i = 0; i < this.adv.length; i++) sum += at(this.adv[i], Math.min(200, Math.max(50, w + (offs ? offs[i] : 0))))
    return sum
  }

  /** The largest size, up to maxSize, at which the line can be set to exactly this width. */
  size(width, maxSize) {
    this.measure()
    const narrow = width / this.total(50)
    const wide = width / this.total(200)
    return Math.max(wide, Math.min(narrow, maxSize))
  }

  /** Spread the letters over the width. `offs` widens some letters; the rest give way. */
  set(width, size, offs) {
    const want = width / size
    let lo = -120, hi = 330
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (this.total(m, offs) < want) lo = m; else hi = m }
    const w = (lo + hi) / 2
    for (let i = 0; i < this.els.length; i++) this.els[i].style.fontStretch = `${Math.min(200, Math.max(50, w + (offs ? offs[i] : 0))).toFixed(2)}%`
    return w
  }
}

/** Where the baseline sits in a line box with line-height 1, as a share of the font size. */
export function baseline(el) {
  const box = document.createElement('div')
  box.style.cssText = 'position:absolute;left:-9999px;top:0;font-size:200px;line-height:1;visibility:hidden'
  box.style.fontFamily = getComputedStyle(el).fontFamily
  box.innerHTML = 'H<i style="display:inline-block;width:1px;height:0"></i>'
  document.body.append(box)
  const y = (box.lastChild.getBoundingClientRect().bottom - box.getBoundingClientRect().top) / 200
  box.remove()
  return y
}
