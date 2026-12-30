// Search: suggestions under the header's search box, and the results on /search/.
// On a wide screen the box is in a panel under the magnifying glass, with a choice of what to search by.
// The indexes (/assets/search.json and search-people.json, made by crv.gen) load the first time they are needed.
(() => {
  const input = document.getElementById('q');
  const form = input.form;
  const hits = form.querySelector('.hits');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const get = (file) => fetch(`/assets/${file}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  let index = null, people = null;

  function load() {
    index ??= get('search').then(({ s, e }) => ({
      shows: s.map(([slug, title, genre, years, label, kind]) => ({ slug, title, genre, years, label, kind, key: norm(title) })),
      episodes: e.map(([show, title, slug, year, have]) => ({ show, title, slug, year, have, key: norm(title) })),
    }));
    index.catch(() => { index = null; });   // allow another try
    return index;
  }
  function loadPeople() {
    people ??= get('search-people').then(({ a, c }) => ({
      actors: a.map(([slug, name, shows]) => ({ slug, name, shows, key: norm(name) })),
      characters: c.map(([show, name, id]) => ({ show, name, id, key: norm(name) })),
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

  /** What the text finds: lists of { one, rows, row }. `by` is the choice in the search panel; without it, shows and episodes. */
  async function find(text, by) {
    const q = norm(text);
    const i = await load();
    const shows = (rows) => ({ one: 'show', rows, row: showRow });
    const episodes = (rows) => ({ one: 'episode', rows, row: (e) => episodeRow(e, i.shows) });
    if (!q) return [];
    if (by === 'year') {
      const y = Number(q);
      const onAir = (s) => { const [first, last = first] = s.years.split('\u2013').map(Number); return first <= y && y <= last; };
      return [{ ...shows(i.shows.filter((s) => s.years && onAir(s)).sort((a, b) => heard(a, b) || a.key.localeCompare(b.key))), of: ' on the air' },
        episodes(i.episodes.filter((e) => e.year === y).sort((a, b) => b.have - a.have))];
    }
    if (by === 'actor') return [{ one: 'actor', rows: match((await loadPeople()).actors, q, (a, b) => b.shows.length - a.shows.length), row: (a) => actorRow(a, i.shows) }];
    if (by === 'character') return [{ one: 'character', rows: match((await loadPeople()).characters, q, () => 0), row: (c) => characterRow(c, i.shows) }];
    return [...(by === 'episode' ? [] : [shows(match(i.shows, q, heard))]), ...(by === 'show' ? [] : [episodes(byTitle(i, q))])];
  }

  const plural = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
  const showRow = (s) => `<a href="/shows/${s.slug}/"><span><b>${esc(s.title)}</b><small>${esc([s.genre, s.years].filter(Boolean).join(', '))}</small></span><span class="can${s.kind === 'none' ? ' no' : ''}">${esc(s.label)}</span></a>`;
  const episodeRow = (e, all) => `<a href="/shows/${all[e.show].slug}/episodes/${e.slug}/"><span><b>${esc(e.title)}</b><small>${esc(all[e.show].title)}${e.year ? `, ${e.year}` : ''}</small></span><span class="can${e.have ? '' : ' no'}">${e.have ? 'In collection' : 'No audio yet'}</span></a>`;
  const actorRow = (a, all) => `<a href="/people/${a.slug}/"><span><b>${esc(a.name)}</b><small>${esc(a.shows.slice(0, 3).map((i) => all[i].title).join(', '))}${a.shows.length > 3 ? ` and ${a.shows.length - 3} more` : ''}</small></span><span class="can">${plural(a.shows.length, 'show')}</span></a>`;
  const characterRow = (c, all) => `<a href="/shows/${all[c.show].slug}/${c.id ? `characters/#c${c.id}` : ''}"><span><b>${esc(c.name)}</b><small>${esc(all[c.show].title)}</small></span></a>`;
  const BY = {
    show: ['Show title', 'Try part of the title.'],
    episode: ['Episode title', 'Try part of the title.'],
    year: ['Year, such as 1947', 'Type a year with four digits, such as 1947.'],
    actor: ['Actor\u2019s name', 'Try only the first or last name.'],
    character: ['Character\u2019s name', 'Try part of the name.'],
  };
  const nothing = (q, by) => `<p>Nothing found for “${esc(q)}”. ${BY[by || 'show'][1]}</p>`;
  const failed = '<p>Search can’t be reached right now. Please try again.</p>';

  // The panel is for wide screens. On a phone the box is always there, and its choice is disabled, so it is not sent.
  const button = document.querySelector('button.find');
  const panel = document.getElementById('search');
  const choice = form.querySelector('fieldset');
  const phone = matchMedia('(max-width: 760px)');
  const plain = input.placeholder;
  const kind = () => (choice.disabled ? null : form.elements.by.value);
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  const open = (on) => { button.setAttribute('aria-expanded', String(on)); if (on) input.focus(); else hits.hidden = true; };
  const label = () => { input.placeholder = kind() ? BY[kind()][0] : plain; };
  const fit = () => { choice.disabled = phone.matches; label(); };
  phone.addEventListener('change', fit);
  fit();
  button.addEventListener('click', () => open(!isOpen()));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { open(false); button.focus(); } });
  choice.addEventListener('change', () => { label(); suggest(); });

  let at = -1;
  async function suggest() {
    const q = input.value.trim(), by = kind();
    at = -1;
    if (!q || (by === 'year' && q.length < 4)) { hits.hidden = true; return; }
    let html;
    try {
      const lists = (await find(q, by)).filter((l) => l.rows.length);
      if (q !== input.value.trim() || by !== kind()) return;
      html = lists.map((l) => `<h3>${plural(l.rows.length, l.one)}${l.of || ''}</h3>${l.rows.slice(0, 6).map(l.row).join('')}`).join('');
      html = html ? `${html}<a href="/search/?${by ? `by=${by}&` : ''}q=${encodeURIComponent(q)}"><b>See everything for “${esc(q)}”</b></a>` : nothing(q, by);
    } catch { html = failed; }
    hits.innerHTML = html;
    hits.hidden = false;
  }
  input.addEventListener('focus', () => { load().catch(() => {}); }, { once: true });
  input.addEventListener('input', suggest);
  input.addEventListener('keydown', (e) => {
    const links = [...hits.querySelectorAll('a')];
    if (e.key === 'Escape') { hits.hidden = true; at = -1; }
    if (hits.hidden || !links.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      at = (at + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((a, i) => a.classList.toggle('on', i === at));
      links[at].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); links[at].click(); }
  });
  document.addEventListener('click', (e) => { if (!panel.contains(e.target) && !button.contains(e.target)) open(false); });

  const results = document.getElementById('results');
  const query = new URLSearchParams(location.search);
  const q = query.get('q')?.trim();
  const by = Object.hasOwn(BY, query.get('by') || '') ? query.get('by') : null;
  if (results && by) { form.elements.by.value = by; label(); }
  if (results && !q && !phone.matches) open(true);
  if (results && q) {
    input.value = q;
    find(q, by).then((lists) => {
      const MAX = by === 'year' ? Infinity : phone.matches ? 25 : 100;   // no word could narrow a year down
      const list = ({ one, of = '', rows, row }) => (rows.length ? `<section><h2>${plural(rows.length, one)}${of}</h2><ul>${rows.slice(0, MAX).map((r) => `<li>${row(r)}</li>`).join('')}</ul>${rows.length > MAX ? `<p>The first ${MAX} are shown. Add a word to narrow it down.</p>` : ''}</section>` : '');
      results.innerHTML = `<h1>Results for “${esc(q)}”</h1>${lists.map(list).join('') || nothing(q, by)}`;
    }, () => { results.innerHTML = `<h1>Search</h1>${failed}`; });
  }
})();
