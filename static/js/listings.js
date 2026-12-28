// Filters for the show list (/shows/) and a show's episode list. Both pages are complete without
// this script: it reveals the controls, then hides or re-orders rows that are already there.
(() => {
  // A phone shows one letter of the full A–Z list, and episodes a page at a time, to keep scrolling short.
  const phone = matchMedia('(max-width: 760px)').matches;
  const press = (buttons, on) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const shows = document.getElementById('all-shows');
  if (shows) {
    const bar = document.querySelector('.filter');
    const [genre, order] = bar.querySelectorAll('select');
    const buttons = [...bar.querySelectorAll('[data-have]')];
    const rows = [...shows.children];
    const items = rows.filter((r) => !r.id);   // a letter's row has an id
    const jump = document.getElementById('letters');
    const params = new URLSearchParams(location.search);
    let have = params.get('a') || '';
    genre.value = params.get('g') || '';
    const letterOf = new Map();
    rows.forEach((r) => { letterOf.set(r, r.id || letterOf.get(r.previousElementSibling)); });
    let letter = [...letterOf.values()].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'l-A';

    const draw = () => {
      let n = 0;
      const one = phone && have === '' && !genre.value && !order.value;
      for (const r of items) {
        const count = Number(r.dataset.recordings);
        r.hidden = !((!genre.value || r.dataset.genre === genre.value) && (have === '' || (have === '1') === count > 0));
        if (!r.hidden) n += 1;
        if (one && letterOf.get(r) !== letter) r.hidden = true;
      }
      const sorted = { year: (a, b) => a.dataset.year - b.dataset.year, stock: (a, b) => b.dataset.recordings - a.dataset.recordings }[order.value];
      shows.append(...(sorted ? [...items].sort(sorted).concat(rows.filter((r) => r.id)) : rows));
      let head = null;
      const letters = new Set();
      for (const r of rows) {
        if (r.id) { head = r; r.hidden = true; } else if (!r.hidden && !sorted) { head.hidden = false; letters.add(head.id); }
      }
      jump.querySelectorAll('a').forEach((a) => { a.hidden = !one && !letters.has(a.hash.slice(1)); if (one && a.hash === `#${letter}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      jump.hidden = Boolean(sorted) || (phone && !one);
      document.querySelector('h1').textContent = `${n} ${n === 1 ? 'show' : 'shows'}${have === '1' ? ' with recordings' : ''}`;
      document.querySelector('.no-match').hidden = n > 0;
      press(buttons, buttons.find((b) => b.dataset.have === have));
      const q = new URLSearchParams();
      if (have) q.set('a', have);
      if (genre.value) q.set('g', genre.value);
      history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '') + location.hash);
    };
    buttons.forEach((b) => b.addEventListener('click', () => { have = b.dataset.have; draw(); }));
    genre.addEventListener('change', draw);
    order.addEventListener('change', draw);
    jump.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a || !phone) return;
      e.preventDefault();
      letter = a.hash.slice(1);
      history.replaceState(null, '', a.hash);
      draw();
    });
    bar.hidden = false;
    if (phone || have || genre.value) draw();
  }

  const people = document.getElementById('all-people');
  if (people) {
    const bar = document.querySelector('.filter');
    const box = bar.querySelector('input');
    const jump = document.getElementById('letters');
    const sections = [...people.children].map((el) => ({ el, rows: [...el.querySelectorAll('li')].map((li) => ({ li, text: norm(li.textContent) })) }));
    const PAGE = phone ? 60 : Infinity;
    let limit = PAGE;
    let letter = (sections.find((s) => `#${s.el.id}` === location.hash) || sections[0]).el.id;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'more-rows';
    more.addEventListener('click', () => { limit += PAGE; draw(); });
    people.after(more);
    const draw = () => {
      const words = norm(box.value).split(' ').filter(Boolean);
      const one = phone && !words.length;
      let n = 0;
      for (const s of sections) {
        let any = false;
        for (const r of s.rows) {
          const match = words.every((w) => r.text.includes(w)) && !(one && s.el.id !== letter);
          if (match) n += 1;
          r.li.hidden = !match || n > limit;
          any = any || !r.li.hidden;
        }
        s.el.hidden = !any;
      }
      jump.hidden = words.length > 0;
      jump.querySelectorAll('a').forEach((a) => { if (one && a.hash === `#${letter}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      document.querySelector('.no-match').hidden = n > 0;
      more.hidden = n <= limit;
      more.textContent = `Show ${Math.min(PAGE, n - limit)} more`;
    };
    box.addEventListener('input', () => { limit = PAGE; draw(); });
    jump.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a || !phone) return;
      e.preventDefault();
      letter = a.hash.slice(1);
      limit = PAGE;
      history.replaceState(null, '', a.hash);
      draw();
    });
    bar.hidden = false;
    draw();
  }

  const episodes = document.getElementById('all-episodes');
  if (episodes) {
    // Also the category pages of CBS Radio Mystery Theater, which are not on the fixed structure yet: .epb, .ti, .nil.
    const bar = document.querySelector('.filter, .epb');
    const box = bar.querySelector('input');
    const buttons = [...bar.querySelectorAll('[data-have]')];
    const rows = [...episodes.children].map((el) => ({ el, text: norm([...el.querySelectorAll('cite, .serial, .ti')].map((t) => t.textContent).join(' ')), have: el.dataset.have || (el.dataset.audio === 'none' ? '0' : '1') }));
    let only = '';
    const PAGE = phone ? 25 : Infinity;
    let limit = PAGE;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = bar.className === 'epb' ? 'btn mo' : 'more-rows';
    more.addEventListener('click', () => { limit += PAGE; draw(); });
    episodes.after(more);
    const draw = () => {
      const q = norm(box.value);
      let n = 0;
      for (const r of rows) {
        r.el.hidden = !((!only || r.have === only) && (!q || r.text.includes(q)));
        if (!r.el.hidden) n += 1;
        if (n > limit) r.el.hidden = true;
      }
      document.querySelector('.no-match, .nil').hidden = n > 0;
      more.hidden = n <= limit;
      more.textContent = `Show ${Math.min(PAGE, n - limit)} more`;
    };
    box.addEventListener('input', () => { limit = PAGE; draw(); });
    buttons.forEach((b) => b.addEventListener('click', () => { only = b.dataset.have; limit = PAGE; press(buttons, b); draw(); }));
    bar.hidden = false;
    draw();
  }
})();
