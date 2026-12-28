// Sends an enquiry. With VITE_FORM_ENDPOINT set, it is posted there as JSON.
// Without it, the visitor's own email app opens with everything written out, and the
// page says exactly that. It never claims a message was sent when it was not.
export const EMAIL = 'info@caesarmagic.com'
export const PHONE = '832.495.2427'
const ENDPOINT = import.meta.env.VITE_FORM_ENDPOINT || ''

export const posts = !!ENDPOINT

export async function send({ subject, lines, fields }) {
  const body = lines.filter(Boolean).join('\n')
  if (ENDPOINT) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...fields, subject, message: body }),   // the whole text, not just the last field
    })
    if (!res.ok) throw new Error(`The form service answered ${res.status}`)
    return { how: 'posted', body }
  }
  const url = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  window.location.href = url
  return { how: 'email', body, subject }
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* no permission: fall through */ }
  const t = document.createElement('textarea')
  t.value = text
  t.setAttribute('readonly', '')
  t.style.cssText = 'position:fixed;opacity:0'
  document.body.append(t)
  t.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  t.remove()
  return ok
}
