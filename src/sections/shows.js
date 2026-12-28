// "What will your guests be doing?" The answer picks the format. Its picture stays face up,
// the other one turns face down, and the choice is already filled in on the form.
import { $, $$ } from '../app.js'
import { trick } from '../lib/trick.js'

const SAYS = {
  'Close-up': 'Then you want close-up. I’ll come to them.',
  'Stage show': 'Then you want the stage show. The whole room, at the same moment.',
  Both: 'Then have both. Close-up while they arrive, the stage show once they sit down.',
  'Not sure yet': 'That’s fine. Tell me about the night and I’ll suggest what fits.',
}

export function shows() {
  const root = $('.shows')
  const reply = $('.ask-reply', root)
  const ways = $$('.way', root)

  root.addEventListener('change', (e) => {
    const pick = e.target.closest('input[name="doing"]')?.value
    if (!pick) return
    reply.innerHTML = '<strong></strong> <span>I’ll fill that in on the form for you.</span>'
    $('strong', reply).textContent = SAYS[pick]
    const one = ways.some((w) => w.dataset.way === pick)
    for (const w of ways) {
      const up = !one || w.dataset.way === pick
      const card = $('.turn', w)
      card.toggleAttribute('data-down', !up)
      card.classList.toggle('is-up', up)
      w.toggleAttribute('data-first', one && up)
    }
    const radio = $$('.form input[name="format"]').find((r) => r.value === pick)
    if (radio) radio.checked = true
  })

  const tease = () => { $('[data-while]', root).hidden = !(trick.card && !trick.solved) }
  tease()
  trick.on(tease)
}
