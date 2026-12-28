// "Work mode": the apps the user chose, opened together.
const usable = (apps) => apps.filter((a) => a.Name && a.AppID && !/uninstall|help|website|manual|documentation|readme/i.test(a.Name) && !/^https?:/i.test(a.AppID));
const MOST = 12;
// apps(): everything in the Start menu. count(name): its open windows. open(app): starts it.
function createWorkMode(store, { apps, count, open, pause = () => new Promise((r) => setTimeout(r, 500)) }) {
  const chosen = () => store.get('workApps') || [];
  let busy = false;
  return {
    chosen,
    async all() { return usable(await apps()).map((a) => ({ id: a.AppID, name: a.Name })).sort((a, b) => a.name.localeCompare(b.name)); },
    // Only apps that are really in the Start menu can be chosen.
    async choose(id, on) {
      const now = chosen().filter((a) => a.id !== id);
      if (on) {
        const app = usable(await apps()).find((a) => a.AppID === id);
        if (!app || now.length >= MOST) return { full: now.length >= MOST };
        now.push({ id, name: app.Name });
      }
      store.set('workApps', now);
      return { ok: true };
    },
    async start() {
      if (busy) return null;
      busy = true;
      try {
        const there = usable(await apps()), r = { opened: [], already: [], missing: [] };
        for (const a of chosen()) {
          const app = there.find((x) => x.AppID === a.id);
          if (!app) { r.missing.push(a.name); continue; }
          if (count(a.name.toLowerCase())) { r.already.push(a.name); continue; }
          open(app); r.opened.push(a.name);
          await pause();
        }
        return r;
      } finally { busy = false; }
    },
  };
}
function sayWork(r) {
  if (!r) return 'Khulchi to, ek minute';
  const out = [r.opened.length ? `Work mode shuru!\nKhulchi: ${r.opened.join(', ')}` : r.already.length ? 'Shob to khola-i ache! Mon diye kaj koro' : ''];
  if (r.opened.length && r.already.length) out.push(`Age thekei khola: ${r.already.join(', ')}`);
  if (r.missing.length) out.push(`Pelam na: ${r.missing.join(', ')}. List theke bad diye dio.`);
  return out.filter(Boolean).join('\n');
}
module.exports = { createWorkMode, sayWork, MOST };
