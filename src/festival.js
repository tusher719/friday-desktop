// Days she dresses up for by herself. In Bangladesh the moon months begin a day after the Saudi calendar that
// Windows and Chromium know; the moon decides in the end, so this can be a day off.
const moon = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' });
function festivalOf(date) {
  const day = date.getDate(), month = date.getMonth() + 1;
  if (month === 4 && day === 14) return { id: 'boishakh', outfit: 'boishakh', say: 'Happy Bengali New Year!\nHow do I look in my Pohela Boishakh outfit?' };
  const part = Object.fromEntries(moon.formatToParts(date).map((p) => [p.type, Number(p.value)]));
  if (part.month === 10 && part.day >= 2 && part.day <= 4) return { id: 'fitr', outfit: 'eid', say: 'Eid Mubarak!\nLook, I am wearing my Eid dress!' };
  if (part.month === 12 && part.day >= 11 && part.day <= 13) return { id: 'adha', outfit: 'eid', say: 'Eid al-Adha Mubarak!\nI put on my Eid dress!' };
  return null;
}
module.exports = { festivalOf };
