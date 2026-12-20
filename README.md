# One API

One API is a single-page, browser-side developer workspace built with Next.js 16 (App Router, Turbopack), React 19 and Tailwind CSS 4. It does three things, and it does all of them locally in your browser:

1. **API Explorer** — paste a website URL and it matches the host against a built-in catalog of 29 providers (GitHub, YouTube, Spotify, Wikipedia, npm, PyPI, Open Library, Stack Overflow, GitLab, Figma, Hugging Face, App Store, Hacker News, DEV, Docker Hub, crates.io, RubyGems, Packagist, NuGet, Maven Central, Homebrew, Google Books, CoinGecko, Frankfurter, Open-Meteo, REST Countries, OpenAlex, Open Food Facts and PokéAPI). You get ready-to-run GET requests for that exact page, rendered as cURL, JavaScript, Python or plain HTTP snippets, along with each provider's auth requirements and rate-limit guidance linked to official docs.
2. **OpenAPI import** — load an OpenAPI 3.x or Swagger 2.0 document (JSON or YAML, up to 5 MiB) and read its operations locally. External `$ref` URLs are never fetched; a spec is limited to 2,500 operations and 4 million characters of output.
3. **Visual Identity** — paste raw stylesheet text or the JSON report produced by `public/inspector.js` (up to 1 MiB) and get a browser-normalized inventory of colors, typography, spacing, shape and motion, or an exportable visual-identity specification with contrast-graded palette.

Saved providers, dark mode and search state persist in `localStorage`. The app makes no network requests of its own and ships no analytics — the only requests anywhere on screen are the ones you copy and run yourself.

Every request URL in the catalog was tested live and returned valid JSON before being added, and every card links the provider's own documentation and policy page. Rate-limit notes are deliberately conservative and services change their limits often — check the linked policy before automating anything.

## Requirements

- Node.js ≥ 20.9 (verified on Node 24.23 with npm 11)

## Commands

```bash
npm ci           # reproducible install (package-lock.json is committed)
npm run dev      # dev server; Turbopack is Next 16's default bundler
npm run build    # production build
npm start        # serve the production build
npm run lint
npm run typecheck
```

## Project layout

- `src/app/page.tsx` — Explorer UI, provider catalog cards, saved list
- `src/app/reports.tsx` — OpenAPI and Visual Identity report rendering
- `src/core/catalog.js` — provider definitions: URL patterns, request builders, policy notes
- `src/core/requests.ts` — URL matching and snippet generation
- `src/core/spec.js` — OpenAPI/Swagger parsing
- `src/core/identity.js`, `src/core/capture.js` — stylesheet and inspector-report analysis
- `src/app/favicon.ico`, `src/app/icon.svg` — tab icon, picked up via Next.js file conventions
- `public/inspector.js` — standalone script you run in a page's console to produce the Visual Identity report

## Database scaffolding is unused

`src/db/`, `src/app/api/health/route.ts`, `drizzle.config.json` and the `drizzle-orm`, `pg` and `dotenv` dependencies come from the starter template. The UI never reads or writes a database. `GET /api/health` pings Postgres and returns `{"ok":true}` only when `DATABASE_URL` points at a reachable database, and 500 otherwise. Removing all of it would not change what the app does.
