// What the visitor did: which card they took and what they wrote on it.
// It lives in this browser tab only. Nothing here is ever sent anywhere.
import { cardInfo } from './cards.js'

const KEY = 'caesar-card'
const subs = new Set()
let state = { face: null, ink: null, planted: false, solved: false }

try {
  const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null')
  if (saved && Number.isInteger(saved.face) && saved.face >= 0 && saved.face < 52) {
    state = { face: saved.face, ink: typeof saved.ink === 'string' ? saved.ink : null, planted: true, solved: saved.solved === true }
  }
} catch { /* private mode: the trick still works, it is just forgotten on reload */ }

export const trick = {
  get face() { return state.face },
  get card() { return state.face == null ? null : cardInfo(state.face) },
  /** The signature as a transparent PNG, or null. */
  get ink() { return state.ink },
  get signed() { return !!state.ink },
  /** True once their card has taken the place of the one in the photograph. */
  get planted() { return state.planted },
  /** True once the photograph has come into focus. */
  get solved() { return state.solved },
  set(next) {
    state = { ...state, ...next }
    try { sessionStorage.setItem(KEY, JSON.stringify(state)) } catch { /* full or blocked */ }
    subs.forEach((f) => f(trick))
  },
  clear() {
    state = { face: null, ink: null, planted: false, solved: false }
    try { sessionStorage.removeItem(KEY) } catch { /* blocked */ }
    subs.forEach((f) => f(trick))
  },
  on(fn) { subs.add(fn); return () => subs.delete(fn) },
}

/** The signature as an image that can be drawn on a card. Resolves to null when there is none. */
export function inkImage() {
  if (!state.ink) return Promise.resolve(null)
  return new Promise((done) => {
    const im = new Image()
    im.onload = () => done(im)
    im.onerror = () => done(null)
    im.src = state.ink
  })
}
