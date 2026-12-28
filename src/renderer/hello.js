// What she adds to her first words, by the time of day. Shared with the main process.
const partOfDay = (hour) => (hour < 4 ? 'night' : hour < 12 ? 'morning' : hour < 16 ? 'noon' : hour < 18 ? 'afternoon' : hour < 21 ? 'evening' : 'night');
const HELLO = { morning: 'Good Morning!', noon: 'Good Afternoon! Dupure kheyecho to?', afternoon: 'Good Afternoon!', evening: 'Good Evening!', night: 'Eto raate o jege acho?' };
const hello = (hour) => HELLO[partOfDay(hour)];
if (typeof module !== 'undefined') module.exports = { partOfDay, hello };
