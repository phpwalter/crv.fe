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

  document.querySelectorAll('.more section').forEach((section) => {
    const heading = section.querySelector('h2');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fold';
    button.textContent = heading.textContent;
    const set = (open) => { section.classList.toggle('folded', !open); button.setAttribute('aria-expanded', String(open)); };
    button.addEventListener('click', () => set(section.classList.contains('folded')));
    heading.replaceChildren(button);
    set(`#${section.id}` === location.hash);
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
