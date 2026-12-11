# crv.fe

Front end for the **Classic Radio Vault**:

- **`templates/`**: Nunjucks page templates that `crv.gen` renders into static HTML
- **`static/`**: CSS, JavaScript, fonts and site-wide images, copied into the web root's `assets/` folder
- **`admin/`**: the curator/admin app (Vue 3 + Vite), served at `/admin`, login required, never indexed

The full architecture is in [crv.gen/docs/ARCHITECTURE.md](https://github.com/phpwalter/crv.gen/blob/main/docs/ARCHITECTURE.md).

## Layout

```
templates/
├── layouts/        base.njk (head, header, footer, JSON-LD slot)
├── partials/       header, footer, card, breadcrumb, audio-player, search-box
└── pages/          home, show, show-list, episode, episode-list, person,
                    genre, genre-list, character, on-this-day, search, about
static/
├── css/            site.css (design tokens + components)
├── js/             listings.js (API-enhanced lists), player.js, search.js
├── fonts/          self-hosted web fonts
└── img/            logo, hero, textures (site-wide art only)
admin/              Vue 3 + Vite curator app
```

Show and genre card images do **not** live here. The generator writes them into each show's folder and into `genre/` from the master images.

## Front-end rules

- Every page is complete HTML before any JavaScript runs. Scripts only add sorting, filtering, paging, search suggestions and audio playback.
- Text is never baked into images. Card titles and years are HTML over the artwork.
- One `<h1>` per page. Headings follow order. Every image has meaningful `alt` text, or `alt=""` if it's decorative.
- No CSS or JS framework on public pages. The admin app uses Vue.

## Admin app

```powershell
cd admin
npm install
copy .env.example .env
npm run dev
```
