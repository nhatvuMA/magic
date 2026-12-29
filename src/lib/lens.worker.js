// The lens at work, away from the page: on a tablet these sums would stop the scrolling.
import { disc } from './disc.js'

onmessage = ({ data: { p, w, h, r } }) => { disc(p, w, h, r); postMessage(p, [p.buffer]) }
