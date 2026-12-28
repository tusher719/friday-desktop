// One set of line drawings for the chat and the popups. They take the colour of the words
// around them. <i data-icon="name"> in a page is filled in; putIcon(element, name) does it later.
(() => {
  const DRAW = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.2 2.5 2.5 4.7-5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
    note: '<path d="M6 3.500h8l4.5 4.500v12.500H6z"/><path d="M9 12h6M9 16h6M13.5 3.500V8.500h5"/>',
    list: '<path d="M10 6.500h10M10 12h10M10 17.500h10"/><path d="m3.5 6.5 1.3 1.3 2.2-2.600M3.5 12l1.3 1.300L7 10.700M3.5 17.500l1.3 1.300L7 16.2"/>',
    pad: '<path d="M7.5 7.500h9a5 5 0 0 1 5 5.500l-.4 3a2.3 2.3 0 0 1-4 1.200L15.5 15.500h-7L6.9 17.200a2.3 2.3 0 0 1-4-1.200l-.4-3a5 5 0 0 1 5-5.500z"/><path d="M8 10v3M6.5 11.500h3M15 11.500h.01M17.5 12.500h.01"/>',
    tidy: '<path d="M3.5 6.500a1.5 1.5 0 0 1 1.5-1.500h4l2 2.500h8a1.5 1.5 0 0 1 1.5 1.500v8.500a1.5 1.5 0 0 1-1.5 1.500H5a1.5 1.5 0 0 1-1.5-1.500z"/><path d="m9 13.5 2.2 2.2 4-4.2"/>',
    camera: '<path d="M4.5 7.500h3l1.7-2.500h5.600l1.7 2.500h3a1 1 0 0 1 1 1v9a1.5 1.5 0 0 1-1.5 1.500H5a1.5 1.5 0 0 1-1.5-1.500v-9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    palette: '<path d="M12 3.500s6 6.2 6 10.500a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.500z"/><path d="M9 14.500a3 3 0 0 0 3 3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    folder: '<path d="M3.5 6.500a1.5 1.5 0 0 1 1.5-1.500h4l2 2.500h8a1.5 1.5 0 0 1 1.5 1.500v8.500a1.5 1.5 0 0 1-1.5 1.500H5a1.5 1.5 0 0 1-1.5-1.500z"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.5-5.800L4 8.500M4 4v4.500h4.500M12 8v4.300l3 1.7"/>',
    work: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M8.5 7.500V5.500a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2M3.5 12.500h17"/>',
    download: '<path d="M12 4v11M7 10.500l5 5 5-5M4.5 19.500h15"/>',
    screen: '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M12 16v4M8 20h8"/>',
    calc: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 7.500h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    watch: '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.500M9.5 3.500h5M12 3.500v3M17.5 7.500l1.3-1.3"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.500V6A2.5 2.5 0 0 0 13 3.500H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.500h2.5"/>',
    pen: '<path d="M4.5 19.500l.8-4L16 4.800a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.400L8.5 18.700z"/><path d="m14 7 3 3"/>',
    star: '<path d="m12 4 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>',
    rock: '<path d="M7 7.5 12.5 5l5.5 2.5 2.5 6-3.5 5.500H7L3.5 14z"/><path d="m7 7.5 4 4.5 7-4.500M11 12l-1.5 7"/>',
    paper: '<path d="M6 3.500h8l4.5 4.500v12.500H6z"/><path d="M13.5 3.500V8.500h5"/>',
    scissors: '<circle cx="6.5" cy="6.5" r="2.8"/><circle cx="6.5" cy="17.5" r="2.8"/><path d="M8.8 8.2 20 17M8.8 15.8 20 7"/>',
    ask: '<path d="M8.5 9a3.5 3.5 0 1 1 5 3.200c-1 .5-1.5 1.2-1.5 2.300M12 18.500h.01"/>',
    cross: '<path d="m5.5 5.5 13 13M18.5 5.500l-13 13"/>', ring: '<circle cx="12" cy="12" r="7.5"/>',
    grid: '<path d="M9 4 9 20M15 4v16M4 9h16M4 15h16"/>',
    cards: '<rect x="3.5" y="6.5" width="10.5" height="14" rx="2"/><path d="M8.5 3.500H18.500a2 2 0 0 1 2 2v11"/>',
    letters: '<path d="m3.5 18 4.5-12 4.5 12M5 14h6M20.5 11v7"/><circle cx="17.5" cy="14.5" r="3"/>',
    chess: '<circle cx="12" cy="7" r="3.2"/><path d="M8.5 11h7M10.5 11c0 3.5-1 5.5-3 7h9c-2-1.5-3-3.5-3-7M6 20.500h12"/>',
    bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.5 1.500h-15zM10 20.500a2.2 2.2 0 0 0 4 0M12 5V3.5"/>',
    cat: '<path d="M5 4.5 8.5 7a9 9 0 0 1 7 0L19 4.500v8a7 7 0 0 1-14 0z"/><path d="M9.5 11.500h.01M14.5 11.500h.01M12 14.200v.8M10.5 16.200a2 2 0 0 0 1.5-1 2 2 0 0 0 1.5 1"/>',
    flower: '<circle cx="12" cy="12" r="2.3"/><path d="M12 9.700a3 3 0 1 1 2.6 1.4 3 3 0 1 1-1 2.8 3 3 0 1 1-3.2 0 3 3 0 1 1-1-2.800A3 3 0 1 1 12 9.700z"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    branch: '<circle cx="7" cy="5.5" r="2.3"/><circle cx="7" cy="18.5" r="2.3"/><circle cx="17" cy="8.5" r="2.3"/><path d="M7 7.800v8.400M17 10.800c0 3.700-4 4.200-8 5.700"/>',
    disk: '<rect x="3.5" y="13" width="17" height="6.5" rx="2"/><path d="M4 13.500 6.5 5.500h11l2.500 8M16.500 16.300h.01"/>',
    trash: '<path d="M4.5 6.500h15M9.5 6.500V4h5v2.500M6.500 6.500l1 13.500h9l1-13.500M10.500 10.500v6M13.500 10.500v6"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.600"/><path d="m4 17.500 5-4.500 3.500 3 3-2.500 5 4"/>',
    leaf: '<path d="M5 19C3.5 10 9 4.5 19.5 4.5 20 15 14 20.5 6.5 17.500M5 19c2-4.5 5-7.5 9-9.5"/>',
    ball: '<circle cx="12" cy="12" r="8.5"/><path d="M5.5 6.500c4 3 4 8 0 11M18.5 6.500c-4 3-4 8 0 11"/>',
    moon: '<path d="M19.5 14.500A8 8 0 1 1 9.5 4.500a6.5 6.5 0 0 0 10 10z"/>',
    cone: '<path d="M7 11a5 5 0 1 1 10 0M6 11h12l-6 10zM9.5 11l4 7"/>',
    house: '<path d="M4 11.5 12 4.500l8 7M6 10v9.500h12V10M10 19.500v-5h4v5"/>',
    melon: '<path d="M3.5 9h17a8.5 8.5 0 0 1-17 0z"/><path d="M9 12.200h.01M12 14h.01M15 12.200h.01"/>',
  };
  window.icon = (name) => {
    const box = document.createElement('i');
    box.className = 'icon'; box.setAttribute('aria-hidden', 'true');
    if (DRAW[name]) box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${DRAW[name]}</svg>`;
    return box;
  };
  window.icon.names = Object.keys(DRAW);
  window.putIcon = (el, name) => el.replaceChildren(...(name ? [window.icon(name)] : []));
  addEventListener('DOMContentLoaded', () => document.querySelectorAll('[data-icon]').forEach((el) => { const i = window.icon(el.dataset.icon); i.dataset.name = el.dataset.icon; el.replaceWith(i); }));
})();
