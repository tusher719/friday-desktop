// Friendship: points for time spent together, levels, and the clothes they unlock.
const LEVELS = [
  { from: 0, name: 'Notun porichoy', outfit: 'school' },
  { from: 20, name: 'Chena mukh', outfit: 'pink' },
  { from: 60, name: 'Bondhu', outfit: 'cat' },
  { from: 120, name: 'Bhalo bondhu', outfit: 'boishakh' },
  { from: 200, name: 'Best friend', outfit: 'princess' },
];
// Free from the start, and only made for the chibi Friday.
const FREE = { pajama: 'Raat er pajama', winter: 'Shiter sweater', eid: 'Eid er jama', denim: 'Denim dungaree' };
const OUTFITS = { school: 'School dress', pink: 'Golapi dress', cat: 'Biral kan', boishakh: 'Boishakhi shaj', princess: 'Rajkonna' };
// Points each time, and how many times a day they count.
const REWARDS = { visit: [5, 1], pet: [1, 10], food: [3, 3], game: [3, 5], angry: [-2, 3] };

function createFriend(store, now = () => new Date()) {
  const f = { points: 0, outfit: 'school', day: '', counts: {}, ...store.friend() };
  const indexOf = (points) => LEVELS.findLastIndex((l) => points >= l.from);
  const unlocked = () => LEVELS.slice(0, indexOf(f.points) + 1).map((l) => l.outfit);
  if (!Number.isFinite(f.points)) f.points = 0;
  const may = (id) => Object.hasOwn(FREE, id) || unlocked().includes(id);
  if (!may(f.outfit)) f.outfit = 'school';

  return {
    get outfit() { return f.outfit; },
    get level() { return indexOf(f.points) + 1; },
    get points() { return f.points; },
    // Returns { counted, levelUp }: levelUp is the new level's data or null.
    add(kind) {
      if (!Object.hasOwn(REWARDS, kind)) return { counted: false, levelUp: null };
      const [points, limit] = REWARDS[kind];
      const today = now().toDateString();
      if (f.day !== today) { f.day = today; f.counts = {}; }
      if ((f.counts[kind] || 0) >= limit) return { counted: false, levelUp: null };
      f.counts[kind] = (f.counts[kind] || 0) + 1;
      const before = indexOf(f.points);
      f.points = Math.max(LEVELS[before].from, f.points + points); // a level is never lost
      const after = indexOf(f.points);
      const levelUp = after > before ? { number: after + 1, ...LEVELS[after], outfitName: OUTFITS[LEVELS[after].outfit] } : null;
      if (levelUp) f.outfit = levelUp.outfit;
      store.setFriend(f);
      return { counted: true, levelUp };
    },
    wear(id) {
      if (!may(id)) return false;
      f.outfit = id;
      store.setFriend(f);
      return true;
    },
    // From a backup: the higher of the two counts, so a level is never lost. True when it went up.
    raise(points) {
      if (!(points > f.points)) return false;
      f.points = points;
      store.setFriend(f);
      return true;
    },
    // `free`: with the ones that need no level.
    outfits: (free = false) => LEVELS.map((l, i) => ({ id: l.outfit, name: OUTFITS[l.outfit], level: i + 1, open: f.points >= l.from, worn: f.outfit === l.outfit }))
      .concat(free ? Object.entries(FREE).map(([id, name]) => ({ id, name, level: 0, open: true, worn: f.outfit === id })) : []),
    describe() {
      const i = indexOf(f.points);
      const next = LEVELS[i + 1];
      return `Level ${i + 1}: ${LEVELS[i].name}\n${next ? `${f.points} / ${next.from} point. Porer level e pabo: ${OUTFITS[next.outfit]}` : `${f.points} point. Amra best friend!`}`;
    },
  };
}

module.exports = { createFriend, OUTFITS };
