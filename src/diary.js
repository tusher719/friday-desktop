// What the user worked on: Windows' own list of recently opened files, and the tasks that were ticked.
// Nothing is recorded by Friday herself.
const fs = require('fs/promises');
const path = require('path');
const dayStart = (now, back) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime(); };
// back: 0 today, 1 yesterday... target(link) gives where a shortcut leads, or null.
async function dayOfWork({ recent, target, todos = [], back = 1, now = Date.now(), most = 60 }) {
  const from = dayStart(now, back), to = dayStart(now, back - 1), names = (await fs.readdir(recent).catch(() => [])).filter((n) => /\.lnk$/i.test(n));
  const links = (await Promise.all(names.map((n) => fs.stat(path.join(recent, n)).then((s) => ({ n, at: s.mtimeMs }), () => null)))).filter((l) => l && l.at >= from && l.at < to).sort((a, b) => b.at - a.at);
  const files = [], seen = new Set();
  for (const { n, at } of links) {
    if (files.length >= most) break;
    const file = target(path.join(recent, n));
    if (!file || !path.isAbsolute(file) || seen.has(file.toLowerCase())) continue;
    seen.add(file.toLowerCase());
    const s = await fs.stat(file).catch(() => null);
    files.push({ file, name: path.basename(file) || file, dir: path.dirname(file), at, folder: Boolean(s?.isDirectory()), gone: !s });
  }
  return { files, tasks: todos.filter((t) => t.done && t.doneAt >= from && t.doneAt < to).map((t) => t.text) };
}
module.exports = { dayOfWork };
