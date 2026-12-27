// Phones only: keep pages short. The full page is already there; this folds the longer sections of a
// show page under their headings and shows a genre's first shows with a button for the rest.
(() => {
  if (!matchMedia('(max-width: 760px)').matches) return;

  // The genre tabs scroll sideways: bring the current one into view.
  const tab = document.querySelector('.tabs [aria-current]');
  if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;

  // A tap elsewhere, or Escape, closes the menu.
  const menu = document.querySelector('.menu');
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });

  // A long list shows its first rows and a button for the next ones.
  const pages = (list, size) => {
    const rows = [...list.children];
    if (rows.length <= size + 3) return;
    rows.slice(size).forEach((el) => { el.hidden = true; });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mo';
    const label = () => { const left = rows.filter((el) => el.hidden).length; button.textContent = `Show ${Math.min(size, left)} more${list.dataset.noun ? ` ${list.dataset.noun}` : ''}`; button.hidden = !left; };
    button.addEventListener('click', () => {
      const next = rows.filter((el) => el.hidden).slice(0, size);
      next.forEach((el) => { el.hidden = false; });
      label();
      next[0].querySelector('a')?.focus({ preventScroll: true });
    });
    list.after(button);
    label();
  };
  document.querySelectorAll('[data-page]').forEach((list) => pages(list, Number(list.dataset.page)));
  document.querySelectorAll('.credit-show .ep-group__list').forEach((list) => pages(list, 10));
  document.querySelectorAll('.credit-show tbody').forEach((body) => { if (body.children.length > 8) foldRows(body); });
  // A link to one row (a character) opens the list far enough to show it.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target && target.hidden) { target.parentElement.querySelectorAll(':scope > [hidden]').forEach((el) => { el.hidden = false; }); target.scrollIntoView(); }

  // A person's credits on one show: the first few episodes, then a button for the rest.
  function foldRows(body) {
    const rest = [...body.children].slice(5);
    rest.forEach((el) => { el.hidden = true; });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mo';
    button.textContent = `Show all ${body.children.length} episodes`;
    button.addEventListener('click', () => { rest.forEach((el) => { el.hidden = false; }); button.remove(); rest[0].querySelector('a')?.focus({ preventScroll: true }); });
    body.closest('table').after(button);
  }

  // A long biography shows its opening lines.
  const bio = document.querySelector('.bio');
  if (bio && bio.scrollHeight > 190) {
    bio.classList.add('clamp');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rm';
    button.textContent = 'Read more';
    button.addEventListener('click', () => { bio.classList.remove('clamp'); button.remove(); });
    bio.after(button);
  }

  const empty = [];
  document.querySelectorAll('.more .shelf, .more .sources').forEach((section) => {
    const heading = section.querySelector('h2');
    // Nothing recorded: named in one line below instead of a heading each.
    if (section.querySelector('.shelf__empty') && !section.querySelector('a, li, tr')) { section.hidden = true; empty.push(heading.textContent); return; }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fold';
    button.textContent = heading.textContent;
    const set = (open) => { section.classList.toggle('folded', !open); button.setAttribute('aria-expanded', String(open)); };
    button.addEventListener('click', () => set(section.classList.contains('folded')));
    heading.replaceChildren(button);
    set(`#${section.id}` === location.hash);
  });
  if (empty.length) {
    const p = document.createElement('p');
    p.className = 'nothing';
    p.textContent = `Not recorded yet: ${empty.join(', ').toLowerCase()}`;
    document.querySelector('.more').append(p);
  }

  // The episodes of each character on a full character list open on a tap.
  document.querySelectorAll('.main-chars .ep-groups, .char-grid .ep-groups').forEach((list) => {
    const box = document.createElement('details');
    box.className = 'where';
    const title = document.createElement('summary');
    title.textContent = 'Episodes';
    list.replaceWith(box);
    box.append(title, list);
  });

  const FIRST = 12;
  const grid = document.querySelector('[data-first]');
  if (grid && grid.children.length > FIRST + 3) {
    const rest = [...grid.children].slice(FIRST);
    rest.forEach((el) => { el.hidden = true; });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mo';
    button.textContent = `Show all ${grid.children.length}`;
    button.addEventListener('click', () => {
      rest.forEach((el) => { el.hidden = false; });
      button.remove();
      rest[0].querySelector('a').focus({ preventScroll: true });
    });
    grid.after(button);
  }
})();
