// People answer "When is it?" in their own words: a day, a month, "New Year's Eve", "not sure yet".
// The message to Caesar has to read well with every one of them.
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?'
const WEEKDAY = '(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\.?,? +)?(?:the +)?'
const NTH = '\\d{1,2}(?:st|nd|rd|th)?'
// One day, or a few to choose from: "Saturday, February 6, 2027", "March 3 or 4", "2/6/2027".
const DAY = new RegExp(`^${WEEKDAY}(?:${MONTH} +${NTH}(?!\\d)|${NTH}(?: +of)? +${MONTH}|\\d{1,4}[/.-]\\d{1,2}(?:[/.-]\\d{1,4})?)(?:[\\s,&–-]|or|and|to|${NTH}|\\d{4}|${MONTH})*$`, 'i')
const OPEN = /^(?:not sure|not set|no (?:date|idea)|tb[dac]\b|unsure|undecided|unknown|i? ?don.?t know|flexible|open\b|any ?time|whenever|\?+$)/i

export function asked({ date, event, name }) {
  const when = date.replace(/[\s.?!]+$/, '') || date
  const what = `${event && event !== 'Something else' ? event : 'An event'}, ${name}`
  if (OPEN.test(when) || OPEN.test(date)) return { hello: 'Hi Caesar, I’m planning an event and the date isn’t set yet.', subject: `Date not set yet. ${what}` }
  if (DAY.test(when)) return { hello: `Hi Caesar, are you free on ${when}?`, subject: `Is ${when} free? ${what}` }
  const short = when.length > 60 ? `${when.slice(0, 57).trim()}…` : when
  return { hello: 'Hi Caesar, I’m planning an event and I’d like to know if you’re free.', subject: `${short[0].toUpperCase()}${short.slice(1)}: ${what}` }
}
