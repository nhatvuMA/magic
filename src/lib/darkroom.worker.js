// The darkroom away from the page. One picture after the other.
import { darkroom } from './darkroom.js'

const room = darkroom()
let last = Promise.resolve()
onmessage = ({ data: { id, job, data } }) => {
  last = last.then(async () => {
    try {
      const made = await room[job](data)
      if (job !== 'card') return postMessage({ id, made })
      const looks = made.map(({ canvas, margin }) => ({ canvas: canvas.transferToImageBitmap(), margin }))
      postMessage({ id, made: looks }, looks.map((l) => l.canvas))
    } catch (e) { postMessage({ id, failed: String(e) }) }
  })
}
