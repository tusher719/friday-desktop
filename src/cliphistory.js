// The last things that were copied. Only in memory: never written to the disk, gone when Friday closes.
const MOST = 30, LONG = 20000;
// sequence(): changes with every copy. secret(): a password manager asked not to keep this one.
function createHistory({ read, sequence, secret = () => false }) {
  let last = null, items = [], id = 0;
  return {
    async look(on = true) {
      const n = sequence();
      if (n === last) return;
      const first = last === null; last = n;
      if (!on || first || secret()) return;
      const text = await read();
      if (sequence() !== n) return; // copied again meanwhile: the next look takes that one
      if (!text || !text.trim() || text.length > LONG) return;
      items = [{ id: ++id, text }, ...items.filter((i) => i.text !== text)].slice(0, MOST);
    },
    list: () => items.map((i) => ({ id: i.id, text: i.text.trim().slice(0, 200) })),
    text: (n) => items.find((i) => i.id === n)?.text ?? null,
    drop(n) { items = items.filter((i) => i.id !== n); },
    clear() { items = []; },
  };
}
// Windows' side of it.
function windowsClipboard(clipboard) {
  const user32 = require('koffi').load('user32.dll');
  const GetClipboardSequenceNumber = user32.func('uint32 __stdcall GetClipboardSequenceNumber()');
  const RegisterClipboardFormatW = user32.func('uint32 __stdcall RegisterClipboardFormatW(str16 name)');
  const IsClipboardFormatAvailable = user32.func('bool __stdcall IsClipboardFormatAvailable(uint32 format)');
  const OpenClipboard = user32.func('bool __stdcall OpenClipboard(void *owner)'), CloseClipboard = user32.func('bool __stdcall CloseClipboard()'), GetClipboardData = user32.func('void * __stdcall GetClipboardData(uint32 format)');
  const kernel32 = require('koffi').load('kernel32.dll'), GlobalLock = kernel32.func('void * __stdcall GlobalLock(void *mem)'), GlobalUnlock = kernel32.func('bool __stdcall GlobalUnlock(void *mem)');
  // The number a program put there: 0 means "do not keep this". When it cannot be read it is not kept either.
  const allowed = () => {
    if (!OpenClipboard(null)) return false;
    try { const mem = GetClipboardData(may), p = mem && GlobalLock(mem); if (!p) return false; try { return require('koffi').decode(p, 'uint32') !== 0; } finally { GlobalUnlock(mem); } } finally { CloseClipboard(); }
  };
  const NEVER = ['ExcludeClipboardContentFromMonitorProcessing', 'Clipboard Viewer Ignore'].map((n) => RegisterClipboardFormatW(n)), may = RegisterClipboardFormatW('CanIncludeInClipboardHistory');
  return {
    sequence: () => GetClipboardSequenceNumber(), read: () => clipboard.readText(),
    secret: () => NEVER.some((f) => IsClipboardFormatAvailable(f)) || (IsClipboardFormatAvailable(may) && !allowed()),
  };
}
module.exports = { createHistory, windowsClipboard };
