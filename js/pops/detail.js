// The dialog with a larger photo and everything known about one Pop.
import { $, esc, externalLink, joined } from '../lib/dom.js';
import { markButtons, paragraph } from './card.js';
import { exclusiveText, seriesAndYear, versionOf } from './catalog.js';
import { markOf } from './marks.js';
import { photo } from './photo.js';

const WIKI = 'https://funko.fandom.com/wiki/Pop!_Animation';
const sourceLink = ({ url }) => (url
  ? externalLink(url, `See it at ${esc(new URL(url).host.replace(/^www\./, ''))}`)
  : externalLink(WIKI, 'Find it on the Funko Wiki'));

export function openDetail(p) {
  const body = $('detail-body');
  body.dataset.id = p.id;
  body.dataset.mark = markOf(p.id);
  body.innerHTML = `<div class="big">${photo(p, 900)}</div>
    <div class="text"><h2 id="detail-name">${esc(p.name)}</h2>
    ${paragraph(joined([p.number && `Box number ${p.number}`, versionOf(p), seriesAndYear(p)]))}
    ${paragraph(exclusiveText(p))}
    ${paragraph(p.borrowedPhoto && 'The photo shows another version of this Pop.')}
    <p>${sourceLink(p)}</p></div>
    ${markButtons(p)}`;
  $('detail').showModal();
}

export function initDetail() {
  $('detail').addEventListener('click', (e) => { if (e.target === $('detail')) $('detail').close(); });
}
