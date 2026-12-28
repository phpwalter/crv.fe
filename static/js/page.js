// Pages on the fixed structure (layouts/page.njk), phones only: fold the longer sections under their headings
// and shorten a long synopsis. It finds sections by id and marks them with data attributes, so it works with any look.
(() => {
  if (!matchMedia('(max-width: 760px)').matches) return;

  // The genres scroll sideways: bring the current one into view.
  const genre = document.querySelector('#genres [aria-current]');
  if (genre) {
    const list = genre.closest('ul'), a = genre.getBoundingClientRect(), b = list.getBoundingClientRect();
    list.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }

  // The episodes stay open at the top of a page. On Adventure pages they come after the crew, and fold.
  const open = document.body.dataset.genre === 'adventure' ? '#related' : '#related, #episodes';
  const empty = [];
  document.querySelectorAll(`article > section:not(${open})`).forEach((section) => {
    const heading = section.querySelector('h2');
    // Nothing recorded: named in one line below instead of a heading each.
    if (section.querySelector('.none') && !section.querySelector('a, li')) { section.hidden = true; empty.push(heading.textContent); return; }
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = heading.textContent;
    const fold = (folded) => { section.toggleAttribute('data-folded', folded); button.setAttribute('aria-expanded', String(!folded)); };
    button.addEventListener('click', () => fold(!section.hasAttribute('data-folded')));
    heading.replaceChildren(button);
    fold(![section.id, heading.id].includes(location.hash.slice(1)));
  });
  if (empty.length) {
    const p = document.createElement('p');
    p.className = 'unrecorded';
    p.textContent = `Not recorded yet: ${empty.join(', ').toLowerCase()}`;
    document.querySelector('#curate, article > nav').before(p);
  }

  // A long synopsis shows its opening lines.
  const synopsis = document.querySelector('.synopsis');
  if (synopsis && synopsis.scrollHeight > 190) {
    synopsis.toggleAttribute('data-clamped', true);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'read-more';
    button.textContent = 'Read more';
    button.addEventListener('click', () => { synopsis.removeAttribute('data-clamped'); button.remove(); });
    synopsis.after(button);
  }
})();
