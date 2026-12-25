// Remembers how far down each page was, so coming back to it continues there.
const places = {};
history.scrollRestoration = 'manual';

const pops = () => [...document.querySelectorAll('#grid [data-id]')];
const topOf = (el) => el.getBoundingClientRect().top;

export function keepPlace(page) {
  // The heights of Pops far away are guesses, so the first one on screen is remembered too.
  const pop = scrollY > 0 ? pops().find((el) => topOf(el) > 0) : null;
  places[page] = { y: scrollY, id: pop?.dataset.id, top: pop && topOf(pop) };
}

export function returnTo(page) {
  const { y = 0, id, top } = places[page] ?? {};
  scrollTo(0, y);
  const pop = id && pops().find((el) => el.dataset.id === id);
  if (!pop) return;
  const adjust = () => scrollBy(0, topOf(pop) - top);
  adjust();
  requestAnimationFrame(() => { adjust(); requestAnimationFrame(adjust); });
}
