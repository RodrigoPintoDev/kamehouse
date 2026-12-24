// The dialog with every photo and everything known about one Pop.
import { $, closeOnOutsideTap, esc, externalLink, joined } from '../lib/dom.js';
import { markButtons, paragraph } from './card.js';
import { allPops, exclusiveText, getPop, seriesAndYear, versionOf } from './catalog.js';
import { markOf } from './marks.js';
import { initOwnForm, ownForm } from './own-form.js';
import { money } from './owned.js';
import { loadOffers, shopLinks } from './shop-links.js';
import { gallery, keptPhoto, placeholder } from './photo.js';

const WIKI = 'https://funko.fandom.com/wiki/Pop!_Animation';
const sourceLink = ({ url }) => externalLink(url ?? WIKI, esc(new URL(url ?? WIKI).host.replace(/^www\./, '')));
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

const slides = () => $('detail-body').querySelector('.slides');
const position = () => Math.round(slides().scrollLeft / slides().clientWidth);

function drawPosition() {
  const count = slides()?.children.length ?? 0;
  const controls = $('detail-body').querySelector('.position');
  controls.hidden = count < 2;
  if (count > 1) controls.querySelector('output').textContent = `${position() + 1} / ${count}`;
}
const move = (by) => slides()?.scrollTo({ left: (position() + by) * slides().clientWidth, behavior: 'smooth' });

export function openDetail(p) {
  const body = $('detail-body');
  body.dataset.id = p.id;
  body.dataset.mark = markOf(p.id);
  body.innerHTML = `<div class="big">${gallery(p, 900)}
      <div class="position" hidden><button type="button" data-move="-1" aria-label="Previous photo">${ARROW}</button><output></output><button type="button" data-move="1" aria-label="Next photo">${ARROW}</button></div></div>
    <div class="text"><h2 id="detail-name">${esc(p.name)}</h2>
    ${paragraph(joined([p.number && `#${p.number}`, versionOf(p), seriesAndYear(p)]))}
    ${paragraph(exclusiveText(p))}
    ${paragraph(p.price && `About ${money(p.price)} in shops`)}
    ${paragraph(p.borrowedPhoto && 'Photo of another version')}
    <p>${sourceLink(p)}</p></div>
    ${markButtons(p)}${shopLinks(p)}${ownForm(p)}`;
  $('detail').showModal();
  drawPosition();
  loadOffers(p, !allPops().some((o) => o.id !== p.id && o.number === p.number && o.franchise === p.franchise && o.line === p.line));
  slides()?.addEventListener('scroll', drawPosition, { passive: true });
}

export function initDetail() {
  closeOnOutsideTap('detail');
  initOwnForm($('detail'));
  $('detail').addEventListener('click', ({ target }) => {
    const by = target.closest('[data-move]')?.dataset.move;
    if (by) move(Number(by));
  });
  // Shops take photos down. The ones that are gone are left out.
  $('detail').addEventListener('error', ({ target }) => {
    if (!('slide' in (target.dataset ?? {}))) return;
    // A dropped connection looks the same as a photo that is gone, so ask twice more.
    const tries = Number(target.dataset.slide);
    if (tries < 2) {
      target.dataset.slide = tries + 1;
      setTimeout(() => { target.src = target.src; }, 1500 * (tries + 1));
      return;
    }
    const all = slides();
    if (!all?.contains(target)) return;
    const pop = getPop($('detail-body').dataset.id);
    if (all.children.length === 1 && markOf(pop.id) === 'have' && !target.dataset.kept) {
      target.dataset.kept = 'yes';
      target.removeAttribute('style');
      target.src = keptPhoto(pop);
      return;
    }
    target.remove();
    if (!all.children.length) all.outerHTML = placeholder(pop);
    drawPosition();
  }, true);
}
