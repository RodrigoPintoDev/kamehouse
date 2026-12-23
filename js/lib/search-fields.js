// What every search field has: a button that empties a search field, there whenever something is typed. Browsers only show theirs while the field is in use.
const CLEAR = '<button type="button" class="clear" aria-label="Clear search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';

export function initSearchFields() {
  for (const field of document.querySelectorAll('input[type=search]')) {
    const box = document.createElement('div');
    box.className = 'search';
    field.replaceWith(box);
    box.append(field);
    box.insertAdjacentHTML('beforeend', CLEAR);
    // The search key puts the phone keyboard away.
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.blur(); });
    box.lastElementChild.addEventListener('click', () => {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.blur(); // keeps the phone keyboard away
    });
  }
}
