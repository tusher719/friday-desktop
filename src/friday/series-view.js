// The popup with the series: the episode seen last, and the next one with one click.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
function toast(text) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; }
async function look() {
  const r = await api.series({ do: 'look' }).catch(() => null);
  el('items').replaceChildren(...(r?.list.length ? r.list.map((s) => {
    const li = make('li', 'show'), text = make('span', 'text', s.show), x = make('button', 'x', '×');
    text.append(make('small', '', `Up to S${s.season} E${s.ep}, ${s.when}`)); li.append(text);
    if (s.next) { const b = make('button', 'play', s.next.season === s.season ? `Play E${s.next.ep}` : `Play S${s.next.season} E${s.next.ep}`); b.addEventListener('click', async () => { const a = await api.series({ do: 'next', key: s.key }).catch(() => null); toast(a?.say || 'Something went wrong'); look(); }); li.append(b); } else li.append(make('span', 'count', 'no next one'));
    x.setAttribute('aria-label', `Remove ${s.show} from the list`); x.addEventListener('click', async () => { await api.series({ do: 'drop', key: s.key }); look(); }); li.append(x);
    return li;
  }) : [make('li', 'empty', !r ? 'Something went wrong' : !r.on ? 'Remembering series is off.\nTurn it on in Menu > Settings.' : 'No series found yet.\nIf a file name contains something like "S01E05", I remember it by myself.')]));
}
el('close').addEventListener('click', () => api.series({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.series({ do: 'close' }); });
api.onSeries(() => { toast(''); look(); });
api.series({ do: 'ready' }).then(look);
