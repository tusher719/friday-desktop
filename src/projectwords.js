// What the user says in the chat about the project book and commit messages.
const { findDue } = require('./due');
const NOT_A_NAME = /^(?:ami|amar|notun|new|ekta|ei|oi|eta|ota|kono|shob|sob|ki|kon|tumi|tomar|git)$/i;

function parseProject(input, now = Date.now()) {
  const said = input.normalize('NFC').replace(/প্রজেক্টের/g, 'project er').replace(/প্রজেক্ট/g, 'project').replace(/কমিট মেসেজ/g, 'commit message').replace(/[?!।.]+$/, '').replace(/\s+/g, ' ').trim();
  const name = (n) => { const s = n?.replace(/^(?:amar|ekta) /i, '').trim(); return s && !NOT_A_NAME.test(s) ? s.slice(0, 60) : null; };
  if (/^(?:amar )?projects? ?(?:er )?(?:khata|notes?|kaj|tasks?)(?: (?:ta|gulo|gula))?(?: (?:dekhao|kholo))?$/i.test(said)) return { type: 'projects' };
  const commit = said.match(/^(?:(.+?) )??(?:git )?commit (?:message|messege|msg)(?: (?:ta|ekta))?(?: (?:likho|likhe dao|lekho|dao|banao|ki hobe|ki likhbo|ki likha uchit))?$/i);
  if (commit) return { type: 'commit', name: name(commit[1]?.replace(/ ?\b(?:project)?(?: ?er)?$/i, '')) };
  const go = said.match(/^(.+?) (?:project(?: ?er)?(?: kaj)?|er kaj|r kaj) (?:shuru|suru|chalu|start)(?: (?:koro|kore dao|kori|korlam|korbo))?$/i) || said.match(/^(?:shuru koro|start) (.+?) project$/i);
  if (go && name(go[1])) return { type: 'project-start', name: name(go[1]) };
  const m = said.match(/^(.+?) project(?: ?(?:er|ta|e))? (.+)$/i), who = name(m?.[1]);
  if (!who) return null;
  const task = m[2].match(/^(?:kaj|tasks?|notes?|todo) ?[:-] ?(.+)$/i);
  if (task) return { type: 'project-task', name: who, text: task[1] };
  if (/^(?:(?:ki|ki ki|koto|koyta) )?(?:(?:kaj|task) )?(?:(?:ki|ki ki|koto|koyta) )?(?:baki|left)(?: ache)?$/i.test(m[2])) return { type: 'project-left', name: who };
  if (!/(?:korbo|korte chai|shuru|suru|start|diye)$/i.test(m[2])) return null;
  const by = m[2].match(/^(.+) diye(?: (.*))?$/i);
  // "kal react diye": the day does not belong to the languages.
  const first = by ? findDue(by[1], now) : {}, due = first.due || findDue(by ? by[2] || '' : m[2], now).due;
  const langs = !by || (first.due && first.text === by[1]) ? '' : first.text.replace(/^(?:(?:shuru|suru|start|ami|te|theke|e|korbo|kore|ke) )+/i, '').replace(/,? (?:ar|and) /gi, ', ').replace(/ (?:shuru|suru|start) (?:korbo|korte chai)$/i, '').trim();
  return due || langs ? { type: 'project-plan', name: who, due: due || null, langs } : null;
}
module.exports = { parseProject };
