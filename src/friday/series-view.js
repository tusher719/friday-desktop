// The popup with the series: the episode seen last, and the next one with one click.
const api = window.assistant, el = (id) => document.getElementById(id);
const make = (tag, name, text) => { const e = document.createElement(tag); e.className = name; if (text !== undefined) e.textContent = text; return e; };
function toast(text) { el('toast').classList.toggle('hidden', !text); el('toast').firstElementChild.textContent = text || ''; }
async function look() {
  const r = await api.series({ do: 'look' }).catch(() => null);
  el('items').replaceChildren(...(r?.list.length ? r.list.map((s) => {
    const li = make('li', 'show'), text = make('span', 'text', s.show), x = make('button', 'x', '×');
    text.append(make('small', '', `S${s.season} E${s.ep} porjonto, ${s.when}`)); li.append(text);
    if (s.next) { const b = make('button', 'play', s.next.season === s.season ? `E${s.next.ep} chalao` : `S${s.next.season} E${s.next.ep} chalao`); b.addEventListener('click', async () => { const a = await api.series({ do: 'next', key: s.key }).catch(() => null); toast(a?.say || 'Ekta jhamela hoyeche'); look(); }); li.append(b); } else li.append(make('span', 'count', 'porer ta nei'));
    x.setAttribute('aria-label', `${s.show} list theke mucho`); x.addEventListener('click', async () => { await api.series({ do: 'drop', key: s.key }); look(); }); li.append(x);
    return li;
  }) : [make('li', 'empty', !r ? 'Ekta jhamela hoyeche' : !r.on ? 'Series mone rakha bondho ache.\nMenu > Setting theke on koro.' : 'Ekhono kono series pelam na.\nFile er nam e "S01E05" er moto thakle ami nijei mone rakhbo.')]));
}
el('close').addEventListener('click', () => api.series({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.series({ do: 'close' }); });
api.onSeries(() => { toast(''); look(); });
api.series({ do: 'ready' }).then(look);
