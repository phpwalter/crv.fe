// A small card beside a link to a show, an actor or a character while the mouse or the keyboard is on it. It only repeats what
// their pages say, and a tap opens the page as always. The facts come from the search indexes (made by crv.gen), loaded once.
(() => {
  if (!matchMedia('(hover: hover) and (min-width: 761px)').matches) return;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const files = {};
  const get = (file) => (files[file] ??= fetch(`/assets/${file}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch((e) => { delete files[file]; throw e; }));
  const slugOf = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const initials = (name) => { const w = name.replace(/^(the|a|an) /i, '').match(/[\p{L}\p{N}]+/gu) || ['?']; return (w.length > 1 ? w[0][0] + w.at(-1)[0] : w[0][0]).toUpperCase(); };
  const picture = (src, name) => (src ? `<img src="${esc(src)}" alt="">` : `<span class="initials" aria-hidden="true">${esc(initials(name))}</span>`);

  /** What a card says: { kind, html }, or null for a link without one. */
  async function about(a) {
    if (a.origin !== location.origin || (a.pathname === location.pathname && !a.hash)) return null;
    let m = /^\/shows\/([^/]+)\/$/.exec(a.pathname);
    if (m) {
      const s = (await get('search')).s.find(([slug]) => slug === m[1]);
      return s && { kind: 'show', html: `${picture(s[6], s[1])}<div><b>${esc(s[1])}</b>${s[3] ? `<p>On the air ${esc(s[3])}</p>` : ''}<p>${esc(s[4])}</p></div>` };
    }
    m = /^\/people\/([^/]+)\/$/.exec(a.pathname);
    if (m) {
      const [{ s }, { a: actors }] = await Promise.all([get('search'), get('search-people')]);
      const p = actors.find(([slug]) => slug === m[1]);
      if (!p) return null;
      const more = p[2].length - 4;
      return { kind: 'person', html: `${picture(p[3] && `/people/${p[0]}/${p[0]}-thumb-192.webp`, p[1])}<div><b>${esc(p[1])}</b><ul>${p[2].slice(0, 4).map((i) => `<li>${esc(s[i][1])}</li>`).join('')}</ul>${more > 0 ? `<p>and ${more} more ${more === 1 ? 'show' : 'shows'}</p>` : ''}</div>` };
    }
    m = /^\/shows\/([^/]+)\/characters\/([^/]*)\/?$/.exec(a.pathname);
    if (m && (m[2] || /^#c\d+$/.test(a.hash))) {
      const [{ s }, { c }] = await Promise.all([get('search'), get('search-people')]);
      const n = s.findIndex(([slug]) => slug === m[1]);
      const x = c.find(([show, name, id]) => show === n && (m[2] ? slugOf(name) === m[2] : `#c${id}` === a.hash));
      return x && { kind: 'person', html: `${picture(x[3].replace('-thumb-96.', '-thumb-192.'), x[1])}<div><b>${esc(x[1])}</b><p>${esc(s[n][1])}</p>${x[4] ? `<p>Played by ${esc(x[4])}</p>` : ''}</div>` };
    }
    return null;
  }

  const card = document.createElement('div');
  card.id = 'preview';
  card.setAttribute('role', 'tooltip');
  card.hidden = true;
  document.body.append(card);
  let link = null, timer;

  function hide() {
    clearTimeout(timer);
    link?.removeAttribute('aria-describedby');
    link = null;
    card.hidden = true;
  }
  async function show(a) {
    hide();
    link = a;
    const x = await about(a).catch(() => null);
    if (link !== a) return;   // the mouse has moved on
    if (!x) { link = null; return; }
    card.dataset.kind = x.kind;
    card.innerHTML = x.html;
    await card.querySelector('img')?.decode().catch(() => {});   // its height decides where the card goes
    if (link !== a) return;
    card.hidden = false;
    a.setAttribute('aria-describedby', 'preview');
    place();
  }
  function place() {
    // Below the link, or above it where there is no room; never past the sides of the page.
    const r = link.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = card;
    const top = document.querySelector('body > header').getBoundingClientRect().bottom, foot = document.querySelector('body > footer').getBoundingClientRect().top;
    const below = r.bottom + 8 + h <= foot || r.top - 8 - h < top;
    card.style.top = `${Math.max(top + 8, Math.min(below ? r.bottom + 8 : r.top - 8 - h, foot - h - 8))}px`;
    card.style.left = `${Math.max(12, Math.min(r.left, document.documentElement.clientWidth - w - 12))}px`;
  }
  const linkAt = (e) => e.target.closest?.('main a:not(nav a, .action, .all a)');
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (card.contains(e.target)) { clearTimeout(timer); return; }
    const a = linkAt(e);
    if (a && a === link) { clearTimeout(timer); return; }
    clearTimeout(timer);
    if (a) timer = setTimeout(show, 300, a);
    else if (link && link !== document.activeElement) timer = setTimeout(hide, 150);
  });
  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('focusin', (e) => { const a = linkAt(e); if (a?.matches(':focus-visible')) show(a); else if (link) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // Moving to a link with the keyboard can scroll the page: its card goes along.
  document.addEventListener('scroll', () => { if (link !== document.activeElement) hide(); else if (!card.hidden) place(); }, { passive: true });
  document.addEventListener('pointerdown', hide);
})();
