// Makes every picture that has the visitor's card in it. Drawing them can take a tablet longer than
// a frame, so it happens in a worker (darkroom.worker.js) and the page only hangs up the results.
// A browser that cannot do that runs the same code on the page.
import { drawPhoto, PHOTO, PRINT, printCard, sheet, soften } from './photo.js'

export function darkroom() {
  let print = null
  const images = {}
  const load = (url) => (images[url] ||= fetch(url).then((r) => { if (!r.ok) throw Error(url); return r.blob() }).then((b) => createImageBitmap(b)).catch((e) => { delete images[url]; throw e }))
  const jpeg = (c) => (c.convertToBlob ? c.convertToBlob({ type: 'image/jpeg', quality: 0.9 }) : new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)))
  const small = () => Promise.all([load('/img/finale-m.webp'), load('/img/finale-hand.webp')])
  return {
    /** Fetches what the small pictures need, before the film takes up the line. */
    warm() { small().catch(() => {}) },
    /** flat: the printed face. ink: the signature or null. The card as the camera saw it, first in steps out of focus, then sharp. */
    card({ flat, ink, steps }) {
      print = printCard(flat, ink)
      const dot = print.getContext('2d').getImageData(print.width / 2, print.height / 2, 1, 1).data
      if (dot[3] < 200) throw Error('nothing was drawn')
      // The sharp one goes to the page and this room keeps its own.
      const copy = sheet(print.width, print.height)
      copy.getContext('2d').drawImage(print, 0, 0)
      return [...steps.map((r) => soften(print, r)), { canvas: copy, margin: PRINT.pad / PRINT.w }]
    },
    /** The photograph as it hangs in the header and beside the deck. */
    async small({ sharp }) {
      const [photo, hand] = await small()
      const c = sheet(560, 840)
      drawPhoto(c.getContext('2d'), photo, hand, print, 0, 0, c.width, sharp)
      return jpeg(c)
    },
    /** The one they can keep, with a white edge like a print. foot: the line of type below it. */
    async large({ foot, edge }) {
      const [photo, hand] = await Promise.all([load('/img/finale.webp'), load('/img/finale-hand.webp')])
      const c = sheet(PHOTO.w + edge * 2, PHOTO.h + edge + foot.height), x = c.getContext('2d')
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
      drawPhoto(x, photo, hand, print, edge, edge, PHOTO.w)
      x.drawImage(foot, 0, PHOTO.h + edge)
      return jpeg(c)
    },
  }
}
