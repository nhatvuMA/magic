// "You don't just watch the magic." The light opens on two fingertips meeting. Then the spark
// between them grows over the picture and the words, and inside it his line goes on: "You become
// part of it." The same light fills the next chapter.
import { $, calm, gsap, lerp, onScreen, smooth, span } from '../app.js'

export function touchScene() {
  const root = $('.touch')
  const stage = $('.touch-stage', root)
  const pic = $('.touch-pic', root)
  const light = $('.touch-light', root)
  const line = $('.touch-say', root)
  const words = $('.touch-words', root)
  const inside = $('.touch-in', root)
  if (calm) return
  let seen = false
  onScreen(root, (on) => { seen = on }, '10% 0px')

  let geo = {}
  const layout = () => {
    const w = stage.clientWidth, h = stage.clientHeight
    const x = light.offsetLeft + 50, y = light.offsetTop + 50
    geo = { w, h, x, y, reach: Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 10 }
    // The middle of the light, seen from the words inside it.
    geo.at = `${(x - words.offsetLeft - inside.offsetLeft).toFixed(1)}px ${(y - words.offsetTop - inside.offsetTop).toFixed(1)}px`
  }
  layout()
  addEventListener('resize', layout)

  gsap.ticker.add(() => {
    if (!seen) return
    const y = (scrollY - root.offsetTop) / geo.h
    const open = smooth(span(y, -0.62, 0.02))
    pic.style.clipPath = open >= 1 ? '' : `circle(${lerp(geo.h * 0.03, geo.reach, open * open).toFixed(1)}px at ${geo.x}px ${geo.y}px)`
    const say = span(y, -0.18, 0.12)
    line.style.clipPath = say >= 1 ? '' : `inset(-10% ${((1 - smooth(say)) * 100).toFixed(1)}% -20% 0)`
    const flood = span(y, 0.32, 0.74), r = geo.reach * Math.pow(flood, 2.1)
    light.style.transform = `scale(${(r / 50).toFixed(3)})`
    inside.style.visibility = flood > 0 ? 'visible' : ''
    inside.style.clipPath = flood >= 1 ? '' : `circle(${r.toFixed(1)}px at ${geo.at})`
    const tone = flood > 0.72 ? 'black' : 'white'
    if (tone !== root.dataset.nav) { root.dataset.nav = tone; dispatchEvent(new Event('tone')) }
  })
}
