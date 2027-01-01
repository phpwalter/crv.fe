// A small card at the mouse pointer while it is on a link to an actor or a character, but not on an actor's picture. It only repeats what
// their pages say, so the keyboard and touch do without it. The facts come from the search indexes (made by crv.gen), loaded once.
(() => {
  if (!matchMedia('(hover: hover) and (min-width: 761px)').matches) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const files = {};
  const get = (file) => (files[file] ??= fetch(`/assets/${file}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch((e) => { delete files[file]; throw e; }));
  const slugOf = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const initials = (name) => { const w = name.replace(/^(the|a|an) /i, '').match(/[\p{L}\p{N}]+/gu) || ['?']; return (w.length > 1 ? w[0][0] + w.at(-1)[0] : w[0][0]).toUpperCase(); };
  const picture = (src, name) => (src ? `<img src="${esc(src)}" alt="">` : `<span class="initials" aria-hidden="true">${esc(initials(name))}</span>`);

  /** What a card says, or null for a link without one. */
  async function about(a) {
    if (a.origin !== location.origin || (a.pathname === location.pathname && !a.hash)) return null;
    let m = /^\/people\/([^/]+)\/$/.exec(a.pathname);
    if (m) {
      const [{ s }, { a: actors }] = await Promise.all([get('search'), get('search-people')]);
      const p = actors.find(([slug]) => slug === m[1]);
      if (!p) return null;
      const more = p[2].length - 4;
      return `${picture(p[3] && `/people/${p[0]}/${p[0]}-thumb-192.webp`, p[1])}<div><b>${esc(p[1])}</b><ul>${p[2].slice(0, 4).map((i) => `<li>${esc(s[i][1])}</li>`).join('')}</ul>${more > 0 ? `<p>and ${more} more ${more === 1 ? 'show' : 'shows'}</p>` : ''}</div>`;
    }
    m = /^\/shows\/([^/]+)\/characters\/([^/]*)\/?$/.exec(a.pathname);
    if (m && (m[2] || /^#c\d+$/.test(a.hash))) {
      const [{ s }, { c }] = await Promise.all([get('search'), get('search-people')]);
      const n = s.findIndex(([slug]) => slug === m[1]);
      const x = c.find(([show, name, id]) => show === n && (m[2] ? slugOf(name) === m[2] : `#c${id}` === a.hash));
      return x && `${picture(x[3].replace('-thumb-96.', '-thumb-192.'), x[1])}<div><b>${esc(x[1])}</b><p>${esc(s[n][1])}</p>${x[4] ? `<p>Played by ${esc(x[4])}</p>` : ''}</div>`;
    }
    return null;
  }

  const card = document.createElement('div');
  card.id = 'preview';
  card.hidden = true;
  document.body.append(card);
  let link = null, timer, x = -1, y = -1;   // x, y: where the pointer is

  function hide() {
    clearTimeout(timer);
    link = null;
    card.hidden = true;
  }
  async function show(a) {
    hide();
    link = a;
    const html = await about(a).catch(() => null);
    if (link !== a) return;   // the mouse has moved on
    if (!html) { link = null; return; }
    card.innerHTML = html;
    await card.querySelector('img')?.decode().catch(() => {});   // its height decides where the card goes
    if (link !== a) return;
    card.hidden = false;
    place();
  }
  function place() {
    // Up and to the right of the pointer; to the left or below where there is no room. It stays where it opened.
    const { offsetWidth: w, offsetHeight: h } = card, gap = 12;
    const top = Math.max(0, document.querySelector('body > header').getBoundingClientRect().bottom);
    card.style.left = `${x + gap + w > document.documentElement.clientWidth ? x - gap - w : x + gap}px`;
    card.style.top = `${y - gap - h < top ? y + gap : y - gap - h}px`;
  }
  const linkAt = (e) => e.target?.closest?.('main a:not(nav a, .action, .all a, #voices a, .people h3 a[href^="/people/"])');
  document.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (card.contains(e.target)) { clearTimeout(timer); return; }
    const a = linkAt(e);
    if (a && a === link) { clearTimeout(timer); return; }
    clearTimeout(timer);
    if (a) timer = setTimeout(show, 300, a);
    else if (link) timer = setTimeout(hide, 150);
  });
  document.documentElement.addEventListener('pointerleave', () => { hide(); x = y = -1; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // When the page stops moving, the pointer can be on another link without having moved itself.
  document.addEventListener('scroll', () => {
    hide();
    timer = setTimeout(() => { const a = linkAt({ target: document.elementFromPoint(x, y) }); if (a) show(a); }, 300);
  }, { passive: true });
  document.addEventListener('pointerdown', hide);
})();
