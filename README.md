# Caesar

A one-page site for Caesar, magician and mentalist in Houston (caesarmagic.com). The page performs one card trick on the visitor and ends at the booking form.

How the trick works is left out of this file on purpose. Please don't publish it.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the finished site to `dist`. It is plain HTML, CSS and JavaScript, so any static host will do.

## On Vercel

Vercel recognizes the project (Vite) and needs no settings. `vercel.json` does three things: it sends the addresses of the old site to the right place on the new one, it lets browsers keep the script and styles (their names change with every build), and it keeps the site out of search results for as long as it lives on a `vercel.app` address.

## Before it goes live

1. **Connect the forms.** Without a form service, both forms open the visitor's own email app with everything written out, and the page says so. To receive enquiries directly, set `VITE_FORM_ENDPOINT` to the address of a service that accepts JSON (Formspree, Basin or your own) and build again. On Vercel that is Settings, Environment Variables, then a new deployment.
2. **Get the original photos, films and logos.** Everything here comes from his current site and is compressed. The client logos are redrawn from his own logo wall, so swap in the companies' official files, and make sure he may show each one.

## Where things are

| | |
|---|---|
| `index.html` | All fixed text, the photos and the structured data for Google |
| `src/app.js` | Scrolling. Phones and tablets scroll by themselves here, so no script may ever hold up a touch |
| `src/sections/` | One file per chapter. Lines that depend on the trick are here |
| `src/stage/deck.js` | The 3D deck. `flat.js` replaces it where WebGL is missing |
| `src/lib/cards.js` | Draws every card, front and back |
| `src/lib/photo.js` | The photograph: light, lens and grain |
| `src/lib/darkroom.js`, `develop.js` | Makes those pictures in the background, so the page never has to wait for them |
| `src/lib/send.js`, `asked.js` | Both forms, and how an enquiry is worded |
| `src/lib/mark.js` | His mark as lines. `vite.config.js` puts it into the page, so it draws itself before the script is there |
| `src/lib/place.js` | Keeps the visitor's place when a phone or tablet is turned |
| `src/styles/base.css` | Colors, type sizes and buttons |
| `src/styles/small.css` | Sturdier headline letters for tablets and phones, where the thin strokes would get lost |
| `src/styles/plain.css` | The page for browsers where the script never arrives |
| `src/styles/contrast.css` | High contrast themes |
| `src/styles/print.css` | The page on paper or as a PDF: two sheets with his shows, his clients and his contact details |
| `public/img/logos/` | His clients' logos. `--w` on each one in `index.html` sets its width against the height of the row |
| `public/video/` | `film.mp4` is his film, with sound. `loop.mp4` and `loop-m.mp4` are the silent cuts for wide and upright screens |

The typeface is Science Gothic, free to use (license in `public/fonts`). Photos, films and his logo belong to Caesar, the client logos to those companies.

Whatever drifts by itself comes to rest a few seconds after the last scroll or pointer movement, and the film has a pause button. With reduced motion switched on, nothing flies, nothing scrolls by itself and the film waits for a click. Everything works from the keyboard.
