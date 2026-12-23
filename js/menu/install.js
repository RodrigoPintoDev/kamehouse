// Installing the site as an app, and keeping it opening without a connection.
import { toast } from '../lib/dom.js';

const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
let offer = null; // Chrome's install prompt, once it allows one

function drawInstall() {
  const possible = Boolean(offer) && !isInstalled();
  document.querySelectorAll('[data-install], [data-install-row]').forEach((el) => { el.hidden = !possible; });
}

async function install() {
  const prompt = offer;
  offer = null; // Chrome only lets each prompt be used once
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === 'accepted') toast('Installing. Look on your home screen.');
  drawInstall();
}

export function initInstall() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; drawInstall(); });
  addEventListener('appinstalled', () => { offer = null; drawInstall(); });
  document.querySelectorAll('[data-install]').forEach((b) => b.addEventListener('click', install));
  drawInstall();
  navigator.serviceWorker?.register('sw.js').then(async () => {
    // The first visit loads before the worker exists, so hand it what the page already used.
    const { active } = await navigator.serviceWorker.ready;
    active.postMessage([location.pathname, 'voice/en.mp3', 'voice/en.json', ...performance.getEntriesByType('resource').map((r) => r.name)]);
  }).catch(() => {});
}
