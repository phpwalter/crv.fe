// Search: suggestions under the header's search box, and the results on /search/.
// The index (/assets/search.json, made by crv.gen) loads the first time someone uses the box.
(() => {
  const input = document.getElementById('q');
  const form = input.form;
  const hits = form.querySelector('.hits');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  let index = null;

  function load() {
    index ??= fetch('/assets/search.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(({ s, e }) => ({
      shows: s.map(([slug, title, genre, years, label, kind]) => ({ slug, title, genre, years, label, kind, key: norm(title) })),
      episodes: e.map(([show, title, slug, year, have]) => ({ show, title, slug, year, have, key: norm(title) })),
    }));
    index.catch(() => { index = null; });   // allow another try
    return index;
  }

  // One wrong, missing or extra letter still finds the show.
  function near(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return a === b;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }

  function find({ shows, episodes }, text) {
    const q = norm(text);
    if (!q) return { shows: [], episodes: [] };
    const words = q.split(' ');
    const bare = (k) => k.replace(/^(the|a|an) /, '');
    const rank = (s) => (s.key.startsWith(q) || bare(s.key).startsWith(q) ? 0 : ` ${s.key}`.includes(` ${q}`) ? 1 : 2);
    let found = shows.filter((s) => words.every((w) => s.key.includes(w)));
    if (!found.length) found = shows.filter((s) => words.every((w) => s.key.split(' ').some((k) => near(w, k))));
    found.sort((a, b) => rank(a) - rank(b) || (a.kind === 'none') - (b.kind === 'none') || a.key.localeCompare(b.key));
    const eps = q.length < 2 ? [] : episodes.filter((e) => e.key.includes(q))
      .sort((a, b) => b.have - a.have || b.key.startsWith(q) - a.key.startsWith(q));
    return { shows: found, episodes: eps, all: shows };
  }

  const plural = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
  const showRow = (s) => `<a href="/shows/${s.slug}/"><span><b>${esc(s.title)}</b><small>${esc([s.genre, s.years].filter(Boolean).join(', '))}</small></span><span class="can${s.kind === 'none' ? ' no' : ''}">${esc(s.label)}</span></a>`;
  const episodeRow = (e, all) => `<a href="/shows/${all[e.show].slug}/episodes/${e.slug}/"><span><b>${esc(e.title)}</b><small>${esc(all[e.show].title)}${e.year ? `, ${e.year}` : ''}</small></span><span class="can${e.have ? '' : ' no'}">${e.have ? 'In collection' : 'No audio yet'}</span></a>`;
  const nothing = (q) => `<p>Nothing found for “${esc(q)}”. Try part of the title.</p>`;
  const failed = '<p>Search can’t be reached right now. Please try again.</p>';

  let at = -1;
  async function suggest() {
    const q = input.value.trim();
    at = -1;
    if (!q) { hits.hidden = true; return; }
    let html;
    try {
      const r = find(await load(), q);
      if (q !== input.value.trim()) return;
      html = (r.shows.length ? `<h3>${plural(r.shows.length, 'show')}</h3>${r.shows.slice(0, 6).map(showRow).join('')}` : '')
        + (r.episodes.length ? `<h3>${plural(r.episodes.length, 'episode')}</h3>${r.episodes.slice(0, 6).map((e) => episodeRow(e, r.all)).join('')}` : '');
      html = html ? `${html}<a href="/search/?q=${encodeURIComponent(q)}"><b>See everything for “${esc(q)}”</b></a>` : nothing(q);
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
  document.addEventListener('click', (e) => { if (!form.contains(e.target)) hits.hidden = true; });

  const results = document.getElementById('results');
  const q = new URLSearchParams(location.search).get('q')?.trim();
  if (results && q) {
    input.value = q;
    load().then((i) => {
      const r = find(i, q);
      const MAX = matchMedia('(max-width: 760px)').matches ? 25 : 100;
      const list = (title, rows, row) => (rows.length ? `<section><h2>${title}</h2><ul>${rows.slice(0, MAX).map((r) => `<li>${row(r)}</li>`).join('')}</ul>${rows.length > MAX ? `<p>The first ${MAX} are shown. Add a word to narrow it down.</p>` : ''}</section>` : '');
      results.innerHTML = `<h1>Results for “${esc(q)}”</h1>${list(plural(r.shows.length, 'show'), r.shows, showRow)}${list(plural(r.episodes.length, 'episode'), r.episodes, (e) => episodeRow(e, r.all))}`
        + (r.shows.length || r.episodes.length ? '' : nothing(q));
    }, () => { results.innerHTML = `<h1>Search</h1>${failed}`; });
  }
})();
