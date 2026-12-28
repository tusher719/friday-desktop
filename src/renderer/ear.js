// Hears what the PC plays while a song, or a video that may be one, is on. Only a few numbers a second leave this page;
// the sound itself is never kept, written down or sent anywhere.
/* global createEar, RATE, LONG, EVERY */
async function hear() { // called by main.js
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  stream.getVideoTracks().forEach((t) => t.stop()); // the picture is not wanted
  const [track] = stream.getAudioTracks();
  if (!track) throw new Error('no sound to hear');
  const audio = new AudioContext({ sampleRate: RATE }), node = audio.createAnalyser(), ear = createEar(), sound = new Float32Array(LONG);
  node.fftSize = LONG;
  audio.createMediaStreamSource(new MediaStream([track])).connect(node);
  await audio.resume();
  setInterval(() => { node.getFloatTimeDomainData(sound); ear.feed(sound); }, EVERY);
  setInterval(() => window.assistant.songSound(ear.tell()), 1000);
  window.assistant.onNewSong(() => ear.clear());
  track.onended = () => window.close();
}
