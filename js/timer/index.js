// The voice timer. The recording is the clock, so what you see always matches what you hear.
import { $, toast } from '../lib/dom.js';
import { KEYS, load, save } from '../lib/storage.js';
import { clock, cuesFor, MAX_SECONDS } from './cues.js';
import { loadVoice, recordTrack } from './track.js';

const DEFAULTS = { total: 330, every: 10, countLast: true };
const audio = new Audio();
let settings;
let prepared = ''; // the settings the recording was made for
let wakeLock;

const isRunning = () => !audio.paused && !audio.ended;
const left = () => Math.max(0, Math.ceil(settings.total - audio.currentTime - 0.05));

function readForm() {
  const total = Math.min(MAX_SECONDS, Math.round(Number($('timer-min').value) * 60 + Number($('timer-sec').value)));
  return { total: total || 0, every: Number($('timer-every').value), countLast: $('timer-last').checked };
}

function draw() {
  const started = Boolean(prepared) && audio.currentTime > 0;
  $('timer-clock').textContent = clock(started ? left() : readForm().total);
  $('timer-start').textContent = isRunning() ? 'Pause' : started && !audio.ended ? 'Continue' : 'Start';
  $('timer-reset').hidden = !started;
}

/** Keeps the screen on while counting. Browsers drop this when the page is hidden, so it is asked for again on return. */
async function holdScreen() {
  if (isRunning() && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}
const releaseScreen = () => { wakeLock?.release(); wakeLock = null; };

async function prepare() {
  settings = readForm();
  const wanted = JSON.stringify(settings);
  if (wanted === prepared) return;
  const file = await recordTrack(cuesFor(settings));
  if (audio.src) URL.revokeObjectURL(audio.src);
  audio.src = URL.createObjectURL(file);
  prepared = wanted;
  save(KEYS.timer, settings);
}

function reset() {
  audio.pause();
  audio.currentTime = 0;
  draw();
}

async function toggle() {
  if (isRunning()) return audio.pause();
  if (readForm().total < 5) return toast('Set at least 5 seconds.');
  $('timer-start').disabled = true;
  $('timer-start').textContent = 'Getting ready';
  try {
    await prepare();
    await audio.play();
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `Timer ${clock(settings.total)}`, artist: 'Shelf', artwork: [{ src: 'icons/512.png', sizes: '512x512', type: 'image/png' }] });
  } catch { toast('The voice did not load. Check your connection and try again.'); }
  finally { $('timer-start').disabled = false; draw(); }
}

export function showTimer() {
  draw();
  loadVoice().catch(() => {}); // ready by the time Start is tapped
}

export function initTimer() {
  const { total, every, countLast } = { ...DEFAULTS, ...load(KEYS.timer) };
  $('timer-min').value = Math.floor(total / 60);
  $('timer-sec').value = total % 60;
  $('timer-every').value = every;
  $('timer-last').checked = countLast;
  $('timer-form').addEventListener('input', () => { if (prepared) { reset(); prepared = ''; } draw(); });
  $('timer-form').addEventListener('submit', (e) => { e.preventDefault(); toggle(); });
  $('timer-reset').addEventListener('click', reset);
  for (const event of ['play', 'pause', 'ended', 'timeupdate', 'seeked']) audio.addEventListener(event, draw);
  audio.addEventListener('play', holdScreen);
  audio.addEventListener('pause', releaseScreen);
  document.addEventListener('visibilitychange', holdScreen);
}
