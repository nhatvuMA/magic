// Has this date gone by? People type dates in many ways, so only what is certainly over counts:
// “sometime in 2027” is fine until 2027 ends, “March 2027” until the end of March.
const MONTHS = ['jan(uary)?', 'feb(ruary)?', 'mar(ch)?', 'apr(il)?', 'may', 'june?', 'july?', 'aug(ust)?', 'sep(t(ember)?)?', 'oct(ober)?', 'nov(ember)?', 'dec(ember)?']
  .map((m) => new RegExp(`\\b${m}\\b`, 'i'))

export function past(text, now = new Date()) {
  const years = text.match(/\b20\d\d\b/g)
  if (!years) return false
  const year = Math.max(...years)
  if (year !== now.getFullYear()) return year < now.getFullYear()
  const plain = text.match(/^\s*(\d{1,2})[/.-](\d{1,2})[/.-]20\d\d\s*$/)      // 4/15/2027
  const month = plain ? plain[1] - 1 : MONTHS.reduce((last, m, i) => (m.test(text) ? i : last), -1)
  if (month < 0 || month > 11) return false
  const days = plain ? [plain[2]] : text.replace(/\b20\d\d\b/g, '').match(/\d+/g)
  return new Date(year, month, (days ? Math.min(31, Math.max(...days)) : 31) + 1) <= now
}
