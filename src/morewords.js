// More words for the chat: time per program, series, Bangla text, commits that wait.
function parseWords(input) {
  const said = input.normalize('NFC').replace(/[?!।.]+$/, '').replace(/\s+/g, ' ').trim(), low = said.toLowerCase();
  if (/^(?:kon (?:kon )?project ?(?:er|e)? )?commit (?:baki|pending)(?: (?:ache|dekhao|koyta|ki))?$|^(?:kon|ki ki) (?:kon )?commit baki(?: ache)?$/.test(low)) return { type: 'commit-left' };
  if (/^(?:kon (?:kon )?(app|project) ?(?:e|er)? (?:koto|kotokkhon) (?:somoy|shomoy|time)|(app|project) (?:er )?(?:somoy|shomoy|time)|screen ?time)(?: .{0,20})?$/.test(low)) return { type: 'app-time', tab: /project/.test(low) ? 'projects' : 'apps' };
  if (/^(?:amar )?series(?: (?:er )?(?:list|gulo|dekhao))*$|^(?:kon episode|kon porjonto) (?:porjonto )?(?:dekhechi|dekhsi|dekhlam)$/.test(low)) return { type: 'series' };
  const next = said.match(/^(.+?) ?(?:er|r) (?:porer|next) (?:episode|ep|porbo)(?: (?:ta )?(?:chalao|chalu koro|kholo|dao|dekhbo))?$/i);
  if (next) return { type: 'series', name: next[1].slice(0, 100) };
  const to = low.match(/^(?:(?:copy kora |clipboard ?(?:er)? )?(?:lekha|text)(?: ?ta)? )?(?:(bijoy|unicode|avro) theke )?(?:ke )?(bijoy|unicode|avro)(?: e)?(?: (?:koro|kore dao|bodlao|banao))$/);
  if (to) return { type: 'bangla', to: to[2] === 'bijoy' ? 'bijoy' : 'unicode' };
  return null;
}
module.exports = { parseWords };
