// Which open windows belong to an app the user names. Plain rules, no Windows calls.
const EXES = {
  'google chrome': 'chrome', 'microsoft edge': 'msedge', 'mozilla firefox': 'firefox', 'visual studio code': 'code', 'visual studio': 'devenv',
  word: 'winword', 'microsoft word': 'winword', 'microsoft excel': 'excel', powerpoint: 'powerpnt', 'microsoft powerpoint': 'powerpnt',
  'file explorer': 'explorer', folder: 'explorer', 'task manager': 'taskmgr', 'command prompt': 'cmd', paint: 'mspaint', 'vlc media player': 'vlc', 'unreal engine': 'unrealeditor', premiere: 'adobe premiere pro', 'after effects': 'afterfx',
};
const squash = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, '');

function matching(windows, name) {
  const want = squash(Object.hasOwn(EXES, name) ? EXES[name] : name);
  if (want.length < 2) return [];
  // Windows' own apps (Calculator, Settings...) share one program; the title is their name.
  const nameOf = (w) => squash(w.exe === 'applicationframehost' ? w.title : w.exe);
  const same = windows.filter((w) => nameOf(w) === want);
  return same.length || want.length < 4 ? same : windows.filter((w) => nameOf(w).startsWith(want));
}
module.exports = { matching };
