// The picture in a link preview needs its full address. Vercel says where a build will live, so a shared
// link shows it before the move to caesarmagic.com too. Anywhere else the addresses stay as written.
const home = process.env.VERCEL_PROJECT_PRODUCTION_URL
const preview = {
  name: 'link-preview',
  transformIndexHtml: (html) => home ? html.replace(/(property="og:(?:image|url)" content="https:\/\/)www\.caesarmagic\.com/g, `$1${home}`) : html,
}

export default {
  plugins: [preview],
  // Three.js uses syntax that iPhones before iOS 16.4 cannot read, so it is translated.
  build: { target: ['es2020', 'safari15', 'chrome100', 'firefox100'] },
}
