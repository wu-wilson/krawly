# Krawly

Krawly is a visual website crawler and health scanner. The visitor enters a URL, and every page, file, and endpoint the crawl finds becomes a node on a live radial map, one ring per click from the start page, with its status shown by its color and shape. A report view lists the same pages.

## Architecture

- **`client/`** is React 19, Vite, TypeScript, and Tailwind CSS v4, with Zustand for state. The whole crawl runs in the browser, in `src/engine/`. The map is laid out by `src/graph/` and drawn on HTML5 Canvas by `src/render/`.
- **`server/`** is a stateless CORS proxy in Express and TypeScript. `/fetch` returns a URL's status and headers and, for a successful (2xx) HTML page, its body. `/head` leaves the body out, and `/` is the health check Railway calls.

The proxy is guarded against SSRF, in `server/src/security/`. Every address a hostname resolves to must be public unicast, checked at connect time so the address validated is the address dialed. Redirects are followed manually so each hop is validated again.

## Commands

- `./launch.sh` installs dependencies on first run, then starts the proxy on port 3001 and the client on 5173. Ctrl+C stops both, and so does either `npm run dev` ending, but not a crashed proxy, since `tsx watch` stays up. Each one starts with `exec` so the script's `kill` reaches npm itself.
- `npm run build` in `client/` and in `server/` is the type check.
- `railway redeploy --service <name> --from-source --yes` deploys `master` to production, where the name is `server` or `client`. Deploys are manual, so only run this when asked.
- `railway config apply` makes changes to `.railway/railway.ts` live, since a deploy doesn't read that file. Run `npm install` in `.railway/` first, then `railway config plan` to preview the changes. Like the deploy, only apply when asked.
- Keep `branch: null` in `.railway/railway.ts`. Naming a branch would probably turn on auto deploys, and leaving it out makes the SDK send `"main"`, which the plan doesn't show.

Check visible changes at phone (390px), desktop (1440px), and ultrawide (2560px) widths.

## Key Decisions

- The map is Canvas rather than SVG, so 200 animated nodes stay smooth.
- `client/public/robots.txt` blocks crawlers from every query-string URL. `?u=` starts a crawl on load, so a bot rendering a shared link would send real proxy traffic to someone else's site, and no param leads to distinct content worth indexing.
- `npm start` in `client/` turns off `serve`'s request log, which would keep the full address of every `?u=` link opened, including any token in it.

## Do NOT

- Write test files or install testing libraries.
- Write comments or docstrings, in any file, unless something outside the repo forces one, such as a library bug or a limit in someone else's API. If code is unclear without one, rename or rewrite it, and record a decision worth keeping in the matching rule or skill.
- Use `any`. Use `unknown` with type narrowing, or define an explicit type.
- Use default exports, except in `vite.config.ts` and `.railway/railway.ts`, which must have one.
- Use inline styles for static values. Keep `style={{...}}` for what Tailwind can't extract: prop-derived sizes and offsets, sizes shared with layout math (`PANEL_WIDTH_REM`, `SHEET_HEIGHT_REM`), and values written by animation loops.
- Use UI component libraries (MUI, Chakra, Radix, shadcn). Build from scratch with Tailwind.
- Allow horizontal overflow on any screen. `index.css` hides it on `html`, so it shows up as cut-off content rather than a scrollbar.
- Show blank screens. Every state (loading, empty, error) must have a designed UI.
- Add a database or authentication to the server.

## Rules and Skills

Each rule in `.claude/rules/` loads when you open a file it covers:

- `code-style.md`: TypeScript, React components, naming, imports, error handling.
- `component-patterns.md`: state, the two views, the URL, copy, the clipboard, announcements, effects and motion, dragging, held keys, double taps.
- `landing.md`: the landing page's layout, address field, recent crawls, demo, silk, and share copy.
- `details.md`: the details' panel and sheet, focus, contents, and actions.
- `report.md`: the report's sorting, rows, and header.
- `styling.md`: UI primitives, sizes, colors, type, visual language, status, interactive states, focus, CSS animation.
- `responsive.md`: breakpoints, how each screen adapts, touch, scroll, zoom, safe areas.
- `map.md`: the map's layers, pages, view, labels, and gestures, plus animation loops.

Read `/crawl-engine` before changing `client/src/engine/` or `server/`.
