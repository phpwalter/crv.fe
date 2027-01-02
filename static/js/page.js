// Pages on the fixed structure (layouts/page.njk): the way back to the top. On phones only: fold the longer sections under their headings
// and shorten long lists and texts. It finds sections by id and marks them with data attributes, so it works with any look.
(() => {
  // On a wide screen, the arrow in the footer shows once the top of the page header is out of sight.
  const up = document.querySelector('.up');
  new IntersectionObserver(([e]) => { up.hidden = e.isIntersecting; }).observe(document.querySelector('.logo'));

  // The spotlight on the home page's banner follows the mouse, and goes back to its resting place after it.
  const banner = document.querySelector('[data-page="home"] article > header');
  if (banner && matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    banner.addEventListener('pointermove', (e) => {
      const box = banner.getBoundingClientRect();
      banner.dataset.held = 'mouse';
      banner.style.setProperty('--x', `${(e.clientX - box.left) / box.width * 100}%`);
      banner.style.setProperty('--y', `${(e.clientY - box.top) / box.height * 100}%`);
    });
    banner.addEventListener('pointerleave', () => { banner.dataset.held = 'rest'; banner.removeAttribute('style'); });
  }

  if (!matchMedia('(max-width: 760px)').matches) return;

  // The genres scroll sideways: bring the current one into view.
  const genre = document.querySelector('#genres [aria-current]');
  if (genre) {
    const list = genre.closest('ul'), a = genre.getBoundingClientRect(), b = list.getBoundingClientRect();
    list.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }

  // The episodes stay open at the top of a page. On Adventure pages they come after the crew, and fold.
  const open = document.body.dataset.genre === 'adventure' ? '#related' : '#related, #episodes, #credits, #works';
  const empty = [];
  // Other pages are one list, or short.
  const folds = ['show', 'episode', 'person'].includes(document.body.dataset.page);
  if (folds) document.querySelectorAll(`article > section:not(${open})`).forEach((section) => {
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

  // The episodes of each character on a full list of them open on a tap.
  document.querySelectorAll('[data-page="characters"] .serials').forEach((list) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Episodes';
    list.replaceWith(details);
    details.append(summary, list);
  });

  // A long list shows its first rows and a button: for the next ones, or for all the rest.
  const shorten = (list, first, step, label) => {
    const rows = [...list.children];
    if (rows.length <= first + 3) return;
    rows.slice(first).forEach((row) => { row.hidden = true; });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'more-rows';
    button.textContent = label(rows.length - first, rows.length);
    button.addEventListener('click', () => {
      const next = rows.filter((row) => row.hidden).slice(0, step);
      next.forEach((row) => { row.hidden = false; });
      const left = rows.filter((row) => row.hidden).length;
      button.textContent = label(left, rows.length);
      button.hidden = !left;
      next[0].querySelector('a')?.focus({ preventScroll: true });
    });
    (list.closest('table') || list).after(button);
  };
  document.querySelectorAll('[data-rows]').forEach((list) => {
    const size = Number(list.dataset.rows);
    shorten(list, size, size, (left) => `Show ${Math.min(size, left)} more ${list.dataset.noun || ''}`.trim());
  });
  document.querySelectorAll('[data-first]').forEach((list) => shorten(list, Number(list.dataset.first), Infinity, (left, all) => `Show all ${all}`));
  // A link to one row (a character) opens the list far enough to show it.
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('[data-rows] > [hidden]')) { target.parentElement.querySelectorAll(':scope > [hidden]').forEach((row) => { row.hidden = false; }); target.parentElement.nextElementSibling.hidden = true; target.scrollIntoView(); }
  document.querySelectorAll('#credits .serials ol').forEach((list) => shorten(list, 10, 10, (left) => `Show ${Math.min(10, left)} more`));
  document.querySelectorAll('#credits tbody').forEach((list) => shorten(list, 5, Infinity, (left, all) => `Show all ${all} episodes`));

  // A long synopsis or biography shows its opening lines.
  const synopsis = document.querySelector('.synopsis, .bio');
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
