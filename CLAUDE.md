# Krawly

## What This Is

Krawly is a visual website crawler and health scanner. The user enters a URL, the app crawls the site in real time, and every discovered page, file, and endpoint becomes a node on a live radial map, one ring per click from the start page, with each node's status shown by its color and shape. A report view lists the same pages.

## Architecture

- **`client/`** is React 19, Vite, TypeScript, and Tailwind CSS v4, with Zustand for state. The whole crawl runs in the browser, in `src/engine/`. The map is laid out by `src/graph/` and drawn on HTML5 Canvas by `src/render/`.
- **`server/`** is a stateless CORS proxy in Express and TypeScript. `/fetch` returns a URL's status and headers and, for a successful (2xx) HTML page, its body. `/head` leaves the body out, and `/` is the health check Railway calls.

The proxy is guarded against SSRF, in `src/security/`. Every address a hostname resolves to must be public unicast, and that's checked at connect time, so the address validated is the address dialed. Redirects are followed manually so each hop is validated again.

## Commands

- `./launch.sh` installs dependencies on first run, then starts the proxy (port 3001) and the client (port 5173). Ctrl+C stops both, and so does either `npm run dev` ending. A crashed proxy doesn't end its own, since `tsx watch` stays up. The script starts each one with `exec` so that its `kill` reaches npm itself.
- `npm run build` in `client/` (tsc and Vite) and in `server/` (tsc) is the type check. There are no tests.
- `railway redeploy --service <name> --from-source --yes` deploys `master` to production, where the name is `server` or `client`. Deploys are manual, so only run this when asked.

## Key Decisions

- The map is Canvas rather than SVG, so 200 animated nodes stay smooth.
- The meta description, `og:description`, and `public/og.png` (1200×630, described by `og:image:alt`) repeat the hero's copy, so change them together.
- `client/public/robots.txt` blocks crawlers from every query-string URL. `?u=` starts a crawl on load, so a bot rendering a shared link would send real proxy traffic to someone else's site, and no param leads to distinct content worth indexing.

## Do NOT

- Write test files or install testing libraries.
- Write comments or docstrings, in any file, unless something outside the repo forces one, such as a library bug or a limit in someone else's API. If code is unclear without one, rename or rewrite it, and record a decision worth keeping in the matching rule or skill.
- Use `any`. Use `unknown` with type narrowing, or define an explicit type.
- Use default exports, except in `vite.config.ts` and `.railway/railway.ts`, which must have one.
- Use inline styles for static values. Use Tailwind classes, and keep `style={{...}}` for what Tailwind can't extract: prop-derived sizes and offsets, sizes shared with layout math (`PANEL_WIDTH`, `SHEET_HEIGHT`), and values written by animation loops.
- Use UI component libraries (MUI, Chakra, Radix, shadcn). Build from scratch with Tailwind.
- Allow horizontal overflow on any screen. `index.css` hides it on `html`, so it shows up as cut-off content rather than a scrollbar.
- Show blank screens. Every state (loading, empty, error) must have a designed UI.
- Add a database or authentication to the server.

## Rules

Each one loads when you open a file it covers.

- `.claude/rules/code-style.md`: TypeScript, React components, naming, imports, error handling.
- `.claude/rules/component-patterns.md`: state, the URL, recent crawls, shared copy, the clipboard, screen reader announcements, held keys, double taps.
- `.claude/rules/map.md`: the map's layers, view, labels, and gestures, and every animation loop.
- `.claude/rules/styling.md`: theming, visual language, status colors, interactive states, focus, CSS animation.
- `.claude/rules/responsive.md`: breakpoints, how each screen adapts, touch screens, safe areas.

## Skills

`/crawl-engine` and `/design-tokens` hold reference knowledge, in `.claude/skills/`. Each one's description says what it covers.
