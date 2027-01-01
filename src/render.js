// Notices when a long render or export is over, from how hard the program works the processor.
// Working by hand goes up and down; a render keeps going. Nothing inside the program is read.
const NAMES = { afterfx: 'After Effects', aerender: 'After Effects', 'adobe premiere pro': 'Premiere', 'adobe media encoder': 'Media Encoder', maya: 'Maya', mayabatch: 'Maya', render: 'Maya', 'cinema 4d': 'Cinema 4D', commandline: 'Cinema 4D', blender: 'Blender', '3dsmax': '3ds Max', capcut: 'CapCut', d5_render: 'D5 Render', 'd5 render': 'D5 Render', unity: 'Unity', ffmpeg: 'Video', handbrake: 'HandBrake', kick: 'Arnold', curaengine: 'Cura' };
// These do one job and then close themselves.
const ENDS = new Set(['aerender', 'mayabatch', 'render', 'commandline', 'ffmpeg', 'kick', 'curaengine']);
const CORES = 1.5, LONG = 90e3, QUIET = 12e3;

// feed([{ pid, name, cpu }], now): cpu is the processor time used so far, in ms.
// Returns [{ name, ms }] for renders that ended.
function createRenderWatch() {
  let known = new Map(), at = null;
  return {
    feed(list, now) {
      const time = at === null ? 0 : now - at, slept = time > 60e3, next = new Map(), out = [];
      at = now;
      for (const { pid, name, cpu } of list) {
        const old = known.get(pid), same = old && old.name === name && cpu >= old.cpu;
        const p = same && !slept ? old : { name, cpu, since: null, last: null };
        if (p === old && time > 0) {
          if ((cpu - p.cpu) / time >= CORES) { p.since ??= now - time; p.last = now; }
          else if (p.since !== null) {
            const ran = p.last - p.since;
            // A short rest between two frames belongs to the render, but not to work by hand.
            if (now - p.last >= (ran >= LONG ? QUIET : 5e3)) { if (ran >= LONG) out.push({ name: NAMES[name], ms: ran }); p.since = p.last = null; }
          }
          p.cpu = cpu;
        }
        next.set(pid, p);
      }
      if (!slept) for (const [pid, p] of known) if (!next.has(pid) && ENDS.has(p.name) && p.since !== null && p.last - p.since >= LONG) out.push({ name: NAMES[p.name], ms: p.last - p.since });
      known = next;
      return out;
    },
    busy: () => [...known.values()].some((p) => p.since !== null && p.last - p.since >= LONG),
  };
}
const sayRender = ({ name, ms }) => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${name} is done! It took ${h ? `${h} hour${h === 1 ? '' : 's'} ` : ''}${m} minute${m === 1 ? '' : 's'}`; };
module.exports = { createRenderWatch, sayRender, NAMES };
