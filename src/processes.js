// The render programs that run now and the processor time each has used. Only names and times.
const koffi = require('koffi');
const kernel32 = koffi.load('kernel32.dll');
koffi.struct('PROCESSENTRY32W', { dwSize: 'uint32', cntUsage: 'uint32', pid: 'uint32', heap: 'uintptr_t', module: 'uint32', threads: 'uint32', parent: 'uint32', pri: 'int32', flags: 'uint32', exe: koffi.array('char16', 260, 'String') });
const Snapshot = kernel32.func('intptr_t __stdcall CreateToolhelp32Snapshot(uint32 flags, uint32 pid)');
const First = kernel32.func('bool __stdcall Process32FirstW(intptr_t snap, _Inout_ PROCESSENTRY32W *entry)');
const Next = kernel32.func('bool __stdcall Process32NextW(intptr_t snap, _Inout_ PROCESSENTRY32W *entry)');
const Open = kernel32.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)');
const Close = kernel32.func('bool __stdcall CloseHandle(intptr_t handle)');
const Times = kernel32.func('bool __stdcall GetProcessTimes(intptr_t handle, _Out_ uint64 *made, _Out_ uint64 *ended, _Out_ uint64 *kernel, _Out_ uint64 *user)');

function running(names) {
  const snap = Snapshot(2, 0), out = [];
  if (snap === -1 || !snap) return out;
  try {
    const e = { dwSize: koffi.sizeof('PROCESSENTRY32W') };
    for (let ok = First(snap, e); ok; ok = Next(snap, e)) {
      const name = e.exe.replace(/\.exe$/i, '').toLowerCase();
      if (!Object.hasOwn(names, name)) continue;
      const handle = Open(0x1000, false, e.pid); // may only ask for its times
      if (!handle) continue;
      const made = [0], ended = [0], kernel = [0], user = [0];
      if (Times(handle, made, ended, kernel, user)) out.push({ pid: e.pid, name, cpu: (Number(kernel[0]) + Number(user[0])) / 1e4 });
      Close(handle);
    }
  } finally { Close(snap); }
  return out;
}
module.exports = { running };
