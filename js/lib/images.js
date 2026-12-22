// Images that did not load. A dropped connection or a busy site is often over in seconds, so they get another chance.
const RETRIES_MS = [12_000, 40_000];

/** Shows `html` in place of the image and tries the image again a little later. */
export function standIn(image, html, retryWith = {}) {
  const holder = document.createElement('template');
  holder.innerHTML = html;
  const stand = holder.content.firstElementChild;
  image.replaceWith(stand);
  const tried = Number(image.dataset.retried ?? 0);
  if (tried >= RETRIES_MS.length) return;
  setTimeout(() => {
    if (!stand.isConnected) return;
    const again = image.cloneNode();
    Object.assign(again.dataset, retryWith.dataset, { retried: tried + 1 });
    if (retryWith.policy) again.referrerPolicy = retryWith.policy;
    if (retryWith.src) again.src = retryWith.src;
    stand.replaceWith(again);
  }, RETRIES_MS[tried]);
}
