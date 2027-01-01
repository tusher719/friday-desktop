// Badges for things done together. Counts are kept with the other data on this PC.
const LIST = [
  ['visit', 7, 'Daily companion', 'Started me on 7 days'],
  ['visit', 30, 'One month together', 'Started me on 30 days'],
  ['pet', 10, 'Queen of cuddles', 'Patted my head 10 times'],
  ['food', 10, 'Snack buddy', 'Fed me 10 times'],
  ['rps-win', 5, 'Magic hands', 'Won rock paper scissors 5 times'],
  ['ttt-win', 1, 'Big thinker', 'Beat me at tic-tac-toe'],
  ['chess-win', 1, 'Chess champion', 'Beat me at chess'],
  ['memory-win', 3, 'Sharp memory', 'Won the memory game 3 times'],
  ['word', 10, 'Word wizard', 'Solved 10 words'],
  ['found', 5, 'Detective', 'Found me 5 times in hide and seek'],
  ['reminder', 10, 'Never forgets', 'Set 10 reminders'],
  ['note', 10, 'Writer', 'Saved 10 notes'],
  ['todo', 10, 'Hard worker', 'Finished 10 tasks'],
  ['pomodoro', 1, 'Focused', 'Finished the first Pomodoro'],
  ['pomodoro', 20, 'Master of focus', 'Finished 20 Pomodoros'],
  ['music', 5, 'Dance partner', 'Danced together to 5 songs'],
  ['late', 1, 'Night owl', 'Stayed up past midnight'],
  ['birthday', 1, 'Birthday', 'Celebrated your birthday together'],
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
    describe: () => `Achievements: ${LIST.filter(has).length} / ${LIST.length}\n${LIST.map((t) => (has(t) ? `✓ ${t.name}` : `- ${t.name}: ${t.how} (${counts[t.what] || 0}/${t.need})`)).join('\n')}`,
  };
}
module.exports = { createTrophies, LIST };
