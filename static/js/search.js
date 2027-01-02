// Search: suggestions under the header's search box, and the results on /search/.
// On a wide screen the box is in a panel under the magnifying glass, with a choice of what to search by.
// On a show's pages it also asks where: in that show (the first choice) or in all shows.
// The indexes (/assets/search.json and search-people.json, made by crv.gen) load the first time they are needed.
(() => {
  const input = document.getElementById('q');
  const form = input.form;
  const hits = form.querySelector('.hits');
  const said = form.querySelector('.said');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const get = (file) => fetch(`/assets/${file}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  let index = null, people = null;

  function load() {
    index ??= get('search').then(({ s, e }) => ({
      shows: s.map(([slug, title, genre, years, label, kind, pic]) => ({ slug, title, genre, years, label, kind, pic, key: norm(title) })),
      episodes: e.map(([show, title, slug, aired, have]) => ({ show, title, slug, aired: String(aired || ''), have, key: norm(title) })),
    }));
    index.catch(() => { index = null; });   // allow another try
    return index;
  }
  function loadPeople() {
    people ??= get('search-people').then(({ a, c }) => ({
      actors: a.map(([slug, name, shows, pic]) => ({ slug, name, shows, pic: pic ? `/people/${slug}/${slug}-thumb-96.webp` : '', key: norm(name) })),
      characters: c.map(([show, name, id, pic]) => ({ show, name, id, pic, key: norm(name) })),
    }));
    people.catch(() => { people = null; });
    return people;
  }

  // One wrong, missing or extra letter still finds the show.
  function near(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return a === b;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }

  /** Rows whose name has every word; if none do, rows with a near miss for every word. Best first. */
  function match(list, q, better) {
    const words = q.split(' ');
    const bare = (k) => k.replace(/^(the|a|an) /, '');
    const rank = (x) => (x.key.startsWith(q) || bare(x.key).startsWith(q) ? 0 : ` ${x.key}`.includes(` ${q}`) ? 1 : 2);
    let found = list.filter((x) => words.every((w) => x.key.includes(w)));
    if (!found.length) found = list.filter((x) => words.every((w) => x.key.split(' ').some((k) => near(w, k))));
    return found.sort((a, b) => rank(a) - rank(b) || better(a, b) || a.key.localeCompare(b.key));
  }
  const heard = (a, b) => (a.kind === 'none') - (b.kind === 'none');
  const byTitle = ({ episodes }, q) => (q.length < 2 ? [] : episodes.filter((e) => e.key.includes(q))
    .sort((a, b) => b.have - a.have || b.key.startsWith(q) - a.key.startsWith(q)));

  /** What the text finds: lists of { one, rows, row }. `by` is the choice in the search panel; without it, shows and episodes.
      `slug` keeps it to one show. */
  async function find(text, by, slug) {
    const q = norm(text);
    let i = await load();
    const n = slug ? i.shows.findIndex((s) => s.slug === slug) : -1;
    const inShow = (list, test) => (slug ? list.filter(test) : list);
    if (slug) i = { ...i, episodes: i.episodes.filter((e) => e.show === n) };
    const shows = (rows) => ({ one: 'show', rows, row: (x) => showRow(x, i.shows, by === 'year' ? '' : q) });
    const episodes = (rows) => ({ one: 'episode', rows, row: (e) => episodeRow(e, i.shows, by === 'year' ? '' : q) });
    if (!q) return [];
    if (by === 'year') {
      const y = Number(q);
      const onAir = (s) => { const [first, last = first] = s.years.split('\u2013').map(Number); return first <= y && y <= last; };
      return [...(slug ? [] : [{ ...shows(i.shows.filter((s) => s.years && onAir(s)).sort((a, b) => heard(a, b) || a.key.localeCompare(b.key))), of: ' on the air' }]),
        episodes(i.episodes.filter((e) => e.aired.slice(0, 4) === String(y)).sort((a, b) => b.have - a.have))];
    }
    if (by === 'actor') return [{ one: 'actor', rows: match(inShow((await loadPeople()).actors, (a) => a.shows.includes(n)), q, (a, b) => b.shows.length - a.shows.length), row: (a) => actorRow(a, i.shows, q) }];
    if (by === 'character') return [{ one: 'character', rows: match(inShow((await loadPeople()).characters, (c) => c.show === n), q, () => 0), row: (c) => characterRow(c, i.shows, q) }];
    return [...(by === 'episode' ? [] : [shows(match(i.shows, q, heard))]), ...(by === 'show' ? [] : [episodes(byTitle(i, q))])];
  }

  const plural = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  /** "January 28, 1941" from 19410128, or as much of it as is known. */
  const date = (d) => [d.slice(4) && `${MONTHS[d.slice(4, 6) - 1]}${d.slice(6) && ` ${Number(d.slice(6))},`}`, d.slice(0, 4)].filter(Boolean).join(' ');

  /** The text with what was typed marked. A near miss has nothing to mark. */
  function marked(text, q) {
    if (!q) return esc(text);
    let key = '';
    const from = [];   // where each letter of the key is in the text
    [...text].forEach((c, i) => { for (const k of norm(c) || (/['\u2019.]/.test(c) ? '' : ' ')) { key += k; from.push(i); } });
    const on = new Set();
    for (const part of key.includes(q) ? [q] : q.split(' ')) {
      for (let at = key.indexOf(part); at >= 0; at = key.indexOf(part, at + part.length)) for (let n = 0; n < part.length; n++) on.add(from[at + n]);
    }
    return [...text].map((c, i) => (on.has(i) ? `<mark>${esc(c)}</mark>` : esc(c))).join('').replaceAll('</mark><mark>', '');
  }
  const initials = (name) => { const w = name.replace(/^(the|a|an) /i, '').match(/[\p{L}\p{N}]+/gu) || ['?']; return (w.length > 1 ? w[0][0] + w.at(-1)[0] : w[0][0]).toUpperCase(); };
  const row = ({ href, pic, name, q, detail, can, no }) => `<a href="${href}">${pic ? `<img src="${esc(pic)}" alt="" width="56" height="44" loading="lazy">` : `<span class="initials" aria-hidden="true">${esc(initials(name))}</span>`}<span class="what"><b>${marked(name, q)}</b><small>${esc(detail)}</small></span>${can ? `<span class="can${no ? ' no' : ''}">${esc(can)}</span>` : ''}</a>`;
  const showRow = (s, all, q) => row({ href: `/shows/${s.slug}/`, pic: s.pic, name: s.title, q, detail: [s.genre, s.years].filter(Boolean).join(', '), can: s.label, no: s.kind === 'none' });
  const episodeRow = (e, all, q) => row({ href: `/shows/${all[e.show].slug}/episodes/${e.slug}/`, pic: all[e.show].pic, name: e.title, q, detail: [all[e.show].title, date(e.aired)].filter(Boolean).join(', '), can: e.have ? 'In collection' : 'No audio yet', no: !e.have });
  const actorRow = (a, all, q) => row({ href: `/people/${a.slug}/`, pic: a.pic, name: a.name, q, detail: `${a.shows.slice(0, 3).map((i) => all[i].title).join(', ')}${a.shows.length > 3 ? ` and ${a.shows.length - 3} more` : ''}`, can: plural(a.shows.length, 'show') });
  const characterRow = (c, all, q) => row({ href: `/shows/${all[c.show].slug}/${c.id ? `characters/#c${c.id}` : ''}`, pic: c.pic, name: c.name, q, detail: all[c.show].title });
  const BY = {
    show: ['shows', 'Try part of the title.'],
    episode: ['episodes', 'Try part of the title.'],
    year: ['by year, such as 1947', 'Type a year with four digits, such as 1947.'],
    actor: ['actors', 'Try only the first or last name.'],
    character: ['characters', 'Try part of the name.'],
  };
  const nothing = (q, by, slug) => `<p>Nothing found for “${esc(q)}”${slug ? ` in ${esc(title())}` : ''}. ${BY[by || 'show'][1]}</p>`;
  const title = () => where.querySelector('span').textContent;
  const total = (lists) => lists.reduce((n, l) => n + l.rows.length, 0);
  const allShows = (n) => `Search all shows (${n.toLocaleString('en-US')} found)`;
  const failed = '<p>Search can’t be reached right now. Please try again.</p>';

  // The panel is for wide screens. On a phone the box is always there, and its choice is disabled, so it is not sent.
  const button = document.querySelector('button.find');
  const panel = document.getElementById('search');
  const clear = form.querySelector('.clear');
  const choice = form.querySelector('.by');
  const where = form.querySelector('.scope');
  const phone = matchMedia('(max-width: 760px)');
  const plain = input.placeholder;
  const kind = () => (choice.disabled ? null : form.elements.by.value);
  /** The show the search is kept to, or null for all shows. */
  const only = () => (!where.disabled && form.elements.in.value === 'show' ? form.elements.show.value : null);
  const url = (q, by, scope) => {
    const show = by && by !== 'show' && form.elements.show.value;
    return `/search/?${show ? `show=${encodeURIComponent(show)}&in=${scope ? 'show' : 'all'}&` : ''}${by ? `by=${by}&` : ''}q=${encodeURIComponent(q)}`;
  };
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  // It always opens empty, without the last search.
  const open = (on) => {
    if (on && !isOpen()) { input.value = ''; label(); }
    button.setAttribute('aria-expanded', String(on));
    if (on) input.focus(); else hits.hidden = true;
  };
  // Leaving the panel with the Tab key closes it, so it never covers what is selected next.
  const leave = (e) => { const to = e.relatedTarget; if (to && to !== button && !panel.contains(to)) { say(''); open(false); } };
  panel.addEventListener('focusout', leave);
  button.addEventListener('focusout', leave);
  // The box says what it searches: "Search actors", or "Search Inner Sanctum episodes" on that show's pages.
  const label = () => {
    input.placeholder = kind() ? `Search ${only() ? `${title()} ` : ''}${BY[kind()][0]}` : plain;
    input.labels[0].textContent = input.placeholder;
    clear.setAttribute('aria-label', input.value ? 'Clear the search' : 'Close the search');
  };
  // Looking for a show by its title means all shows; the other choices go back to what was picked before.
  let picked = 'show';
  const scope = () => {
    const [here, all] = form.elements.in;
    here.disabled = kind() === 'show';
    (here.disabled || picked === 'all' ? all : here).checked = true;
  };
  const fit = () => { choice.disabled = phone.matches; where.disabled = where.hidden || phone.matches; scope(); label(); };
  if (!where.hidden) form.elements.by.value = 'episode';
  phone.addEventListener('change', fit);
  fit();
  button.addEventListener('click', () => open(!isOpen()));
  // The X and Esc clear the box first, then close the panel.
  const back = () => {
    say('');
    if (input.value) { input.value = ''; hits.hidden = true; label(); input.focus(); } else { open(false); button.focus(); }
  };
  clear.addEventListener('click', back);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.preventDefault(); back(); } });
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (phone.matches) input.focus(); else open(true);
  });
  choice.addEventListener('change', () => { scope(); label(); suggest(); });
  where.addEventListener('change', () => { picked = form.elements.in.value; label(); suggest(); });
  hits.addEventListener('click', (e) => { if (e.target.closest('button')) { picked = 'all'; scope(); label(); suggest(); input.focus(); } });

  // Tells a screen reader what was found, once the typing pauses.
  let saying;
  const say = (text) => { clearTimeout(saying); said.textContent = ''; if (text) saying = setTimeout(() => { said.textContent = text; }, 500); };

  async function suggest() {
    const q = input.value.trim(), by = kind(), slug = only();
    label();
    say('');
    if (!q || (by === 'year' && q.length < 4)) { hits.hidden = true; return; }
    let html, found = '';
    try {
      const lists = (await find(q, by, slug)).filter((l) => l.rows.length);
      const elsewhere = slug && !lists.length ? total(await find(q, by)) : 0;
      if (q !== input.value.trim() || by !== kind() || slug !== only()) return;
      found = lists.map((l) => `${plural(l.rows.length, l.one)}${l.of || ''}`).join(', ');
      html = lists.map((l) => `<h3>${plural(l.rows.length, l.one)}${l.of || ''}</h3>${l.rows.slice(0, 6).map(l.row).join('')}`).join('');
      html = html ? `${html}<a href="${esc(url(q, by, slug))}"><b>See everything for “${esc(q)}”</b></a>`
        : nothing(q, by, slug) + (elsewhere ? `<button type="button">${allShows(elsewhere)}</button>` : '');
    } catch { html = failed; }
    hits.toggleAttribute('data-first', hits.hidden);   // the first results come in one after the other
    hits.innerHTML = html;
    hits.hidden = false;
    say(found ? `${found} found` : [...hits.children].map((el) => el.textContent).join(' '));
  }
  input.addEventListener('focus', () => { load().catch(() => {}); }, { once: true });
  input.addEventListener('input', suggest);
  // The arrow keys go through what was found and back to the box. Typing carries on in the box.
  form.addEventListener('keydown', (e) => {
    if (hits.hidden || (e.target !== input && !hits.contains(e.target))) return;
    const stops = [input, ...hits.querySelectorAll('a, button')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      stops.at((stops.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1)) % stops.length).focus();
    } else if (e.key === 'Escape' && phone.matches) { hits.hidden = true; input.focus(); }
    else if (e.target !== input && (e.key === 'Backspace' || (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey))) input.focus();
  });
  document.addEventListener('click', (e) => { const path = e.composedPath(); if (!path.includes(panel) && !path.includes(button)) open(false); });   // the path also holds a button that has just been replaced

  const results = document.getElementById('results');
  const query = new URLSearchParams(location.search);
  const q = query.get('q')?.trim();
  const by = Object.hasOwn(BY, query.get('by') || '') ? query.get('by') : null;
  if (results && by) form.elements.by.value = by;
  if (results) fit();
  if (results && !q && !phone.matches) open(true);
  if (results && q) {
    input.value = q;
    document.title = `“${q}” | ${document.title}`;
    showResults().catch(() => { results.innerHTML = `<h1>Search</h1>${failed}`; });
  }
  async function showResults() {
    // A search that began on a show's page names it, so the results can switch between that show and all shows.
    const own = by && by !== 'show' && (await load()).shows.find((s) => s.slug === query.get('show'));
    if (own) {
      form.elements.show.value = own.slug;
      where.querySelector('span').textContent = own.title;
      where.hidden = false;
      picked = query.get('in') === 'all' ? 'all' : 'show';
      fit();
    }
    const slug = own && picked === 'show' ? own.slug : null;
    const lists = await find(q, by, slug);
    const MAX = by === 'year' ? Infinity : phone.matches ? 25 : 100;   // no word could narrow a year down
    const list = ({ one, of = '', rows, row }) => (rows.length ? `<section><h2>${plural(rows.length, one)}${of}</h2><ul>${rows.slice(0, MAX).map((x) => `<li>${row(x)}</li>`).join('')}</ul>${rows.length > MAX ? `<p>The first ${MAX} are shown. Add a word to narrow it down.</p>` : ''}</section>` : '');
    const other = own ? `<a href="${esc(url(q, by, !slug))}">${slug ? allShows(total(await find(q, by))) : `Search only ${esc(own.title)}`}</a>` : '';
    results.innerHTML = `<h1>Results for “${esc(q)}”</h1>${own ? `<p class="scope">Searched in ${slug ? esc(own.title) : 'all shows'}. ${other}</p>` : ''}${lists.map(list).join('') || nothing(q, by, slug)}`;
  }
})();
