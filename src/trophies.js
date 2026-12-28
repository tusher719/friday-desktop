// Badges for things done together. Counts are kept with the other data on this PC.
const LIST = [
  ['visit', 7, 'Protidiner bondhu', '7 din amake chaliyecho'],
  ['visit', 30, 'Ek masher shathi', '30 din amake chaliyecho'],
  ['pet', 10, 'Ador er rani', '10 bar mathay haat buliyecho'],
  ['food', 10, 'Khabar er dosto', '10 bar khaiyecho'],
  ['rps-win', 5, 'Haat er jadu', 'Rock paper scissors e 5 bar champion'],
  ['ttt-win', 1, 'Matha khatano', 'Tic-Tac-Toe te amake hariyecho'],
  ['chess-win', 1, 'Dabar raja', 'Chess e amake hariyecho'],
  ['memory-win', 3, 'Tukhor matha', 'Memory khelay 3 bar jitecho'],
  ['word', 10, 'Shobdo-raja', '10 ta shobdo khuje peyecho'],
  ['found', 5, 'Goyenda', 'Lukochuri te 5 bar khuje peyecho'],
  ['reminder', 10, 'Kichui bhulo na', '10 ta reminder diyecho'],
  ['note', 10, 'Lekhok', '10 ta note rekhecho'],
  ['todo', 10, 'Kajer manush', '10 ta kaj shesh korecho'],
  ['pomodoro', 1, 'Mon diye kaj', 'Prothom Pomodoro shesh korecho'],
  ['pomodoro', 20, 'Kajer raja', '20 ta Pomodoro shesh korecho'],
  ['music', 5, 'Nacher shathi', '5 bar gaan e eksathe nechechi'],
  ['late', 1, 'Raat jaga pakhi', 'Raat 12 ta-r pore o chilam'],
  ['birthday', 1, 'Jonmodin', 'Tomar jonmodin eksathe'],
].map(([what, need, name, how]) => ({ what, need, name, how }));

function createTrophies(store) {
  const counts = { ...store.get('trophies') };
  const has = (t) => (counts[t.what] || 0) >= t.need;
  return {
    // Counts it and returns the badge it earned, or null.
    add(what) {
      if (!LIST.some((t) => t.what === what)) return null;
      const before = counts[what] || 0;
      counts[what] = before + 1;
      store.set('trophies', counts);
      return LIST.find((t) => t.what === what && t.need === counts[what]) || null;
    },
    // From a backup: the higher count of each. Returns how many badges that brought.
    raise(others) {
      const had = LIST.filter(has).length;
      let more = false;
      for (const { what } of LIST) if (others?.[what] > (counts[what] || 0)) { counts[what] = others[what]; more = true; }
      if (more) store.set('trophies', counts);
      return { more, badges: LIST.filter(has).length - had };
    },
    summary: () => `${LIST.filter(has).length} / ${LIST.length}`,
    describe: () => `Achievement: ${LIST.filter(has).length} / ${LIST.length}\n${LIST.map((t) => (has(t) ? `✓ ${t.name}` : `- ${t.name}: ${t.how} (${counts[t.what] || 0}/${t.need})`)).join('\n')}`,
  };
}
module.exports = { createTrophies, LIST };
