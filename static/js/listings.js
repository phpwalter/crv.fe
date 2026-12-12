// Sort controls for card lists. The page is complete without this script
// (lists are A–Z in the HTML); it only re-orders cards in the browser.
//
//   <div class="sort" data-sort-for="LIST_ID" hidden>
//     <button data-sort="title" aria-pressed="true">A–Z</button>
//     <button data-sort="year"  aria-pressed="false">Years</button>
//   </div>
//   <ul id="LIST_ID"> <li data-sort-title="…" data-sort-year="…"> … </ul>
(() => {
  const compare = {
    title: (a, b) => a.dataset.sortTitle.localeCompare(b.dataset.sortTitle),
    year: (a, b) => (Number(a.dataset.sortYear) - Number(b.dataset.sortYear)) || compare.title(a, b),
  };

  document.querySelectorAll('.sort[data-sort-for]').forEach((control) => {
    const list = document.getElementById(control.dataset.sortFor);
    if (!list) return;
    const buttons = control.querySelectorAll('button[data-sort]');
    control.hidden = false;

    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const by = compare[button.dataset.sort];
        if (!by) return;
        [...list.children].sort(by).forEach((li) => list.appendChild(li));
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      });
    });
  });
})();
