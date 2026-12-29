// The door to the darkroom. Pictures are ordered here and come back when they are done. Should the
// worker fail, or not answer, the page makes them itself.
import { darkroom } from './darkroom.js'

const orders = new Map()
let worker = null           // not tried yet. false: this browser has none that works
let room = null             // the one on the page
let latest = null           // the last card, in case it has to be made again on the page
let count = 0

function open() {
  if (worker !== null) return worker
  worker = false
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return worker
  try {
    worker = new Worker(new URL('./darkroom.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, made, failed } }) => {
      const order = orders.get(id)
      if (!order) return
      if (failed) return order.job === 'card' ? close() : settle(id, () => order.no(Error(failed)))
      settle(id, () => order.yes(made))
    }
    worker.onerror = close
  } catch { worker = false }
  return worker
}
function settle(id, how) { clearTimeout(orders.get(id).timer); orders.delete(id); how() }
/** No worker after all. Whatever is still open is made on the page. */
function close() {
  if (worker) worker.terminate()
  worker = false
  for (const [id, { job, data, yes }] of [...orders]) settle(id, () => yes(here(job, data)))
}
async function here(job, data) {
  room ||= darkroom()
  if (job !== 'card' && latest && !latest.here) await here('card', latest.data)
  if (job === 'card') latest.here = true
  return room[job](data)
}

async function order(job, data, pass = () => [data, []]) {
  if (!open()) return here(job, data)
  // Copies go to the worker, so the page still has everything it needs if that fails.
  const [copy, moved] = await pass()
  if (!worker) return here(job, data)
  return new Promise((yes, no) => {
    const id = ++count
    orders.set(id, { job, data, yes, no, timer: job === 'card' ? setTimeout(close, 6000) : 0 })
    worker.postMessage({ id, job, data: copy }, moved)
  })
}

/** Opens the darkroom before anybody needs it. */
export const prepare = () => { if (open()) order('warm', {}).catch(() => {}) }
/** From out of focus to sharp, as canvases that can hang on the page, each with the room around the card. */
export async function developCard(flat, ink, steps) {
  const data = { flat, ink, steps }
  latest = { data, here: false }
  const made = await order('card', data, async () => {
    const a = await createImageBitmap(flat), b = ink ? await createImageBitmap(ink) : null
    return [{ flat: a, ink: b, steps }, b ? [a, b] : [a]]
  })
  return made.map(({ canvas: from, margin }) => {
    if (from instanceof HTMLCanvasElement) return { canvas: from, margin }
    const canvas = Object.assign(document.createElement('canvas'), { width: from.width, height: from.height })
    canvas.getContext('bitmaprenderer').transferFromImageBitmap(from)
    return { canvas, margin }
  })
}
/** The photograph with the last card in it, as a JPEG: small, with the card sharp or not. */
export const developSmall = (sharp) => order('small', { sharp })
/** And as large as it is. foot is a canvas with the line below the picture. */
export const developLarge = (foot, edge) => order('large', { foot, edge }, async () => { const f = await createImageBitmap(foot); return [{ foot: f, edge }, [f]] })
