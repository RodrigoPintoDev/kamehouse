// Installing the site as an app, and keeping it opening without a connection.
import { $, toast } from '../lib/dom.js';

const isInstalled = () => matchMedia('(display-mode: standalone)').matches;
let offer = null; // Chrome's install prompt, once it allows one

function drawInstall() {
  const installed = isInstalled();
  document.querySelectorAll('[data-install]').forEach((b) => { b.hidden = installed || !offer; });
  $('install-note').textContent = installed ? 'You are using the installed app.'
    : offer ? 'Opens full screen from your home screen, and works without a connection.'
      : 'In Chrome, open the menu and tap Add to home screen. If you already installed it, open it from there.';
}

async function install() {
  const prompt = offer;
  offer = null; // Chrome only lets each prompt be used once
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === 'accepted') toast('Installing. Look for Shelf on your home screen.');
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
    active.postMessage([location.pathname, 'voice/en.wav', 'voice/en.json', ...performance.getEntriesByType('resource').map((r) => r.name)]);
  }).catch(() => {});
}
