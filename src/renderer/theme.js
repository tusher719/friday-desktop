// The colour of this window: set before anything is drawn, changed everywhere at once,
// and the little palette in the title that chooses it.
(() => {
  const api = window.assistant, root = document.documentElement, now = api?.theme?.() || { theme: 'golapi', look: 'chibi', list: [] };
  root.dataset.theme = now.theme; root.dataset.look = now.look;
  let sheet = null, button = null;
  function mark() { sheet?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === root.dataset.theme))); }
  // The names stand on this window's own background, not on that of the theme they name.
  function names() { const c = getComputedStyle(root); sheet.style.setProperty('--name', c.getPropertyValue('--text')); sheet.style.setProperty('--over', c.getPropertyValue('--soft')); }
  function close() { sheet?.remove(); sheet = null; button?.setAttribute('aria-expanded', 'false'); }
  function open() {
    sheet = document.createElement('div'); sheet.className = 'colours'; sheet.setAttribute('role', 'radiogroup'); sheet.setAttribute('aria-label', 'Choose a colour');
    for (const [id, name] of now.list) {
      const b = document.createElement('button'), dot = document.createElement('i'), label = document.createElement('span');
      b.type = 'button'; b.dataset.theme = id; b.setAttribute('role', 'radio'); label.textContent = name.replace(/ .*/, ''); b.append(dot, label);
      b.addEventListener('click', () => api.setTheme(id)); sheet.append(b);
    }
    names();
    button.closest('header').after(sheet); button.setAttribute('aria-expanded', 'true'); mark();
  }
  api?.onTheme?.((id) => {
    root.classList.add('recolour'); root.dataset.theme = id; void root.offsetWidth;
    setTimeout(() => root.classList.remove('recolour'), 60);
    if (sheet) { names(); mark(); }
  });
  addEventListener('DOMContentLoaded', () => {
    const x = document.querySelector('header #close');
    if (!x || !now.list.length) return;
    button = document.createElement('button'); button.type = 'button'; button.className = 'palette'; button.append(window.icon('palette')); button.title = 'Change colour'; button.setAttribute('aria-label', 'Change colour'); button.setAttribute('aria-expanded', 'false');
    button.addEventListener('pointerdown', (e) => e.stopPropagation()); // not the start of dragging the chat
    button.addEventListener('click', () => (sheet ? close() : open()));
    x.before(button);
    document.addEventListener('pointerdown', (e) => { if (sheet && !sheet.contains(e.target) && !button.contains(e.target)) close(); }, true);
    document.addEventListener('keydown', (e) => { if (sheet && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } }, true);
  });
})();
