import './styles/base.css'
import './styles/nav.css'
import './styles/act.css'
import './styles/page.css'
import './styles/finale.css'
import './styles/book.css'
import './styles/small.css'
import './styles/plain.css'
import './styles/contrast.css'
import './styles/print.css'
import { calm, gsap, handheld, wait } from './app.js'
import { turns } from './lib/turn.js'
import { spreads } from './lib/spread.js'
import { forget } from './lib/fit.js'
import { keepPlace } from './lib/place.js'
import { nav } from './sections/nav.js'
import { act } from './sections/act.js'
import { opening } from './sections/opening.js'
import { touchScene } from './sections/touch.js'
import { shows } from './sections/shows.js'
import { bill } from './sections/bill.js'
import { faces } from './sections/faces.js'
import { about } from './sections/about.js'
import { connections } from './sections/connections.js'
import { finale } from './sections/finale.js'
import { book } from './sections/book.js'
import { keeper } from './sections/keeper.js'

// A script that arrives very late still gets its show.
const page = document.documentElement
page.classList.add('js')
page.classList.toggle('handheld', handheld)

const fonts = document.fonts.load("900 100px 'Science Gothic'", 'CAESAR').catch(() => {})
const him = document.querySelector('.him img')
const portrait = him.complete ? Promise.resolve() : new Promise((r) => { him.onload = him.onerror = r })

const header = nav()
const first = act()
touchScene()
turns()
shows()
bill()
const crowd = faces()
about()
const web = connections()
const last = finale()
book()
spreads()
const photo = keeper(last)
const settle = keepPlace()
document.querySelector('[data-year]').textContent = new Date().getFullYear()
page.dataset.ready = ''

// Sections that measure themselves, from the top of the page down.
const measure = () => { crowd.layout(); web.layout(); last.layout(); header.read(); photo.read() }
// A slow line does not keep anyone in the dark: after a moment the page opens with what it has.
const ready = Promise.race([Promise.all([fonts, portrait]), wait(2500)]).then(() => { first.layout() })
opening(ready, (instant) => first.open(instant)).then(measure)
// Lines are fitted to the letter, so measure again whenever the typeface turns up.
// (A turned tablet reports its fonts before it reports its new shape.)
const again = () => { forget(); settle(); first.layout(); measure() }
document.fonts.ready.then(again)
document.fonts.addEventListener?.('loadingdone', again)
let timer
let wide = innerWidth, high = innerHeight
addEventListener('resize', () => {
  // On a phone or a tablet the browser's own bars come and go while the page moves. Nothing here
  // depends on them, and measuring everything again would be felt under the finger.
  if (handheld && innerWidth === wide && Math.abs(innerHeight - high) < 140) return
  wide = innerWidth; high = innerHeight
  clearTimeout(timer)
  timer = setTimeout(measure, 120)
})
// Whoever enlarges the text or spreads it out changes every measurement. The first words give it away.
let tall = 0
new ResizeObserver(([e]) => {
  const was = tall
  tall = Math.round(e.contentRect.height)
  if (was && was !== tall) { clearTimeout(timer); timer = setTimeout(again, 120) }
}).observe(document.querySelector('.hero-copy'))

if (import.meta.env.DEV) Object.assign(window, { gsap, first, last, calm })
