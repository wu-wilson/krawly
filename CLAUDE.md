# CLAUDE.md — Krawly

## What This Is

Krawly is a visual website crawler and health scanner. The user enters a URL, the app crawls the site in real time, and every discovered page, file, and endpoint becomes a node on a live radial map, one ring per click from the start page, with each node's status shown by its color and shape. A report view lists the same pages, as a sortable table on wide screens and a two-line list on smaller ones.

## Architecture

- **client/** — React 19 + Vite + TypeScript. Tailwind CSS v4. Zustand for state, including the current view and filters (restored from and mirrored to the URL). All crawl logic runs client-side in `src/engine/`. The map is laid out by `src/graph/` and drawn on HTML5 Canvas by `src/render/`, which the landing page's demo shares.
- **server/** — Express + TypeScript CORS proxy. Two proxy endpoints — `/fetch` (status plus the body of successful (2xx) HTML pages, the only content the crawler reads) and `/head` (status check only) — plus a `/` health check that returns `{ status: 'ok', service: 'krawly-proxy' }`. Stateless. Outbound fetches are guarded against SSRF: every address a hostname resolves to must be public unicast, checked at connect time so the address validated is the address dialed, and redirects are followed manually so each hop is re-validated (see `src/security/`). A request the browser abandons is abandoned upstream too.

## Commands

- `./launch.sh` installs dependencies on first run and starts the proxy (port 3001) and the client (port 5173).
- `npm run build` in `client/` (tsc and Vite) and in `server/` (tsc) is the type check; there are no tests.

## Key Decisions

- Canvas rendering instead of SVG for the map, so 200 animated nodes stay smooth.
- The meta description, `og:description`, and `public/og.png` (1200×630, described by `og:image:alt`) repeat the hero's copy, so change them together.
- The map is a radial tree, with each branch's share of the circle proportional to the leaf pages under it and children in discovery order. Only parent→child links are drawn; other links appear under "Linked from" in the detail panel.
- Crawlers are blocked from every query-string URL (`client/public/robots.txt`) — `?u=` auto-starts a crawl on load, so a bot rendering a shared link drives real proxy traffic at a third-party site. No param yields distinct indexable content anyway.

## Do NOT

- Write test files or install testing libraries.
- Write comments or docstrings, in any file, unless something outside the repo forces one, such as a library bug or a limit in someone else's API. If code is unclear without one, rename or rewrite it, and record a decision worth keeping in the matching rule or skill.
- Use inline styles for static values — use Tailwind classes instead. Inline `style={{...}}` is reserved for values Tailwind can't statically extract: prop-derived sizes and offsets, sizes shared with layout math (`PANEL_WIDTH`, `SHEET_HEIGHT`), and values written by animation loops.
- Add a database or authentication to the server.
- Show blank screens — every state (loading, empty, error) must have a designed UI.

## Rules (path-scoped — loaded automatically when editing matching files)

- `.claude/rules/code-style.md` — TypeScript, React component structure, exports, import ordering, naming, error handling.
- `.claude/rules/component-patterns.md` — State management, shared copy, conditional styles, Canvas patterns.
- `.claude/rules/styling.md` — Theming, visual language, interactive states, animation.
- `.claude/rules/responsive.md` — Mobile-first breakpoints and per-component responsive behavior.

## Skills (reference knowledge, invoke with `/crawl-engine` or `/design-tokens`)

- `.claude/skills/crawl-engine/` — How the crawl engine works: queue flow, hard caps, proxy interaction, node statuses.
- `.claude/skills/design-tokens/` — Exact color hex values, typography, map glyphs, the logo, animation durations.
