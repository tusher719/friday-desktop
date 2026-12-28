// How loud the PC is playing right now, from 0 to 1, or null when that cannot be known.
// Only the level is read, never the sound itself.
const koffi = require('koffi');

const ole32 = koffi.load('ole32.dll');
const CoInitializeEx = ole32.func('int32 __stdcall CoInitializeEx(void *reserved, uint32 mode)');
const CoCreateInstance = ole32.func('int32 __stdcall CoCreateInstance(void *clsid, void *outer, uint32 context, void *iid, _Out_ void **out)');
const Release = koffi.proto('uint32 __stdcall Release(void *self)');
const GetEndpoint = koffi.proto('int32 __stdcall GetEndpoint(void *self, int flow, int role, _Out_ void **out)');
const Activate = koffi.proto('int32 __stdcall Activate(void *self, void *iid, uint32 context, void *params, _Out_ void **out)');
const GetPeak = koffi.proto('int32 __stdcall GetPeak(void *self, _Out_ float *peak)');

function guid(text) {
  const h = text.replace(/-/g, ''), b = Buffer.from(h, 'hex');
  b.subarray(0, 4).reverse(); b.subarray(4, 6).reverse(); b.subarray(6, 8).reverse();
  return b;
}
const ENUMERATOR = guid('BCDE0395-E52F-467C-8E3D-C4579291692E');
const IENUMERATOR = guid('A95664D2-9614-4F35-A746-DE8DB63617E6');
const IMETER = guid('C02216F6-8C67-4B5B-9D00-D008E73E0064');
const IVOLUME = guid('5CDF2C82-841E-4546-9722-0CF74078229A');
const GetVolume = koffi.proto('int32 __stdcall GetVolume(void *self, _Out_ float *level)');
const GetMuted = koffi.proto('int32 __stdcall GetMuted(void *self, _Out_ int *muted)');
const call = (object, slot, proto, ...args) => koffi.call(koffi.decode(koffi.decode(object, 'void *'), slot * 8, 'void *'), proto, object, ...args);

let enumerator = null;
let meter = null, knob = null;
let openedAt = 0;
function open() {
  openedAt = Date.now();
  if (meter) call(meter, 2, Release);
  if (knob) call(knob, 2, Release);
  meter = knob = null;
  const out = [null];
  if (!enumerator) {
    CoInitializeEx(null, 2); // already done by Electron: harmless
    if (CoCreateInstance(ENUMERATOR, null, 23, IENUMERATOR, out) !== 0) return;
    enumerator = out[0];
  }
  if (call(enumerator, 4, GetEndpoint, 0, 1, out) !== 0) return; // no speakers
  const device = out[0];
  if (call(device, 3, Activate, IMETER, 23, null, out) === 0) meter = out[0];
  if (call(device, 3, Activate, IVOLUME, 23, null, out) === 0) knob = out[0];
  call(device, 2, Release);
}

function level() {
  if (Date.now() - openedAt > 5000) open(); // the user may have changed speakers
  if (!meter) return null;
  const peak = [0];
  return call(meter, 3, GetPeak, peak) === 0 ? peak[0] : null;
}

// Where the volume stands, 0 to 100, 0 when muted, or null.
function volume() {
  if (Date.now() - openedAt > 5000) open();
  if (!knob) return null;
  const at = [0], off = [0];
  if (call(knob, 9, GetVolume, at) !== 0 || call(knob, 15, GetMuted, off) !== 0) return null;
  return off[0] ? 0 : Math.round(at[0] * 100);
}
module.exports = { level, volume };
