// Turns the announcements into one recording as long as the countdown. A phone keeps playing a recording
// with the screen locked, like music, while a page that speaks on a timer would be put to sleep.
const RATE = 24000;
const TAIL_SECONDS = 2; // room for "Time's up"
let voice;

/** Loads the recorded voice once, as { clip name: samples }. */
export function loadVoice() {
  voice ??= Promise.all([fetch('voice/en.mp3').then((r) => r.arrayBuffer()), fetch('voice/en.json').then((r) => r.json())]).then(async ([sound, index]) => {
    const samples = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(sound)).getChannelData(0);
    return Object.fromEntries(Object.entries(index).map(([name, [start, length]]) => [name, Int16Array.from(samples.subarray(start, start + length), (v) => v * 32767)]));
  });
  voice.catch(() => { voice = null; }); // so the next try loads it again
  return voice;
}

function wavHeader(samples) {
  const view = new DataView(new ArrayBuffer(44));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples * 2, true);
  return view;
}

/** Returns the recording as a file. */
export async function recordTrack(cues) {
  const clips = await loadVoice();
  const second = new Blob([new Int16Array(RATE)]); // silence, reused so long timers stay light
  const parts = [];
  let length = 0;
  const silence = (samples) => {
    for (let i = 0; i < Math.floor(samples / RATE); i++) parts.push(second);
    parts.push(new Int16Array(samples % RATE));
    length += samples;
  };
  for (const { at, clips: names } of cues) {
    silence(Math.max(0, Math.round(at * RATE) - length));
    for (const name of names) { parts.push(clips[name]); length += clips[name].length; }
  }
  silence(TAIL_SECONDS * RATE);
  return new Blob([wavHeader(length), ...parts], { type: 'audio/wav' });
}
