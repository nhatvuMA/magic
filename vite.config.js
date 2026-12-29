import { MARK_H, MARK_PATH, MARK_THREADS, MARK_W } from './src/lib/mark.js'

// The picture in a link preview needs its full address. Vercel says where a build will live, so a shared
// link shows it before the move to caesarmagic.com too. Anywhere else the addresses stay as written.
const home = process.env.VERCEL_PROJECT_PRODUCTION_URL
const preview = {
  name: 'link-preview',
  transformIndexHtml: (html) => home ? html.replace(/(property="og:(?:image|url)" content="https:\/\/)www\.caesarmagic\.com/g, `$1${home}`) : html,
}

// His mark draws itself while the page loads, so it has to be in the page before any script is.
const mark = {
  name: 'opening-mark',
  transformIndexHtml: (html) => html.replace('<!-- his mark, from src/lib/mark.js -->', `<svg viewBox="0 0 ${MARK_W} ${MARK_H}"><mask id="draw" maskUnits="userSpaceOnUse" x="-40" y="-40" width="${MARK_W + 80}" height="${MARK_H + 80}">${MARK_THREADS.map((d) => `<path d="${d}" pathLength="1"/>`).join('')}</mask><path d="${MARK_PATH}" mask="url(#draw)"/></svg>`),
}

export default {
  plugins: [preview, mark],
  // Three.js uses syntax that iPhones before iOS 16.4 cannot read, so it is translated.
  build: { target: ['es2020', 'safari15', 'chrome100', 'firefox100'] },
}
