---
name: design-tokens
description: Exact color hex values, typography, map glyphs, the web-cell logo, and animation constants for Krawly's light system.
user-invocable: true
---

# Design Tokens

The exact colors, type, and timings, and how the map and logo are drawn. `.claude/rules/styling.md` covers how to apply them.

The source of truth for colors is the `@theme` block in `client/src/index.css`. Each color there is a hex `--color-*` token that Tailwind turns into utilities (`--color-accent` gives `bg-accent`, and `bg-accent/10` at 10%). The dot grid's `--graph-grid` and the silk's `--silk-*` have no utilities, so they sit on `:root` and are read with `var()`.

Canvas can't read CSS variables, so the map's colors are hex in `client/src/render/colors.ts`. The ones it shares with `index.css` have to change with it. The greys for nodes, waiting nodes, links, and arrowheads live only there.

## Colors

### Surfaces

- ground `#F6F7F9` (landing page)
- surface `#FFFFFF` (app, windows, panels, fields)
- canvas `#FBFBFC` (map backdrop), with a `#DDE1E7` dot grid

### Ink

- ink `#0B0D12` (text, primary buttons), ink-hover `#2A2F3B`
- ink-2 `#454C59` (secondary text, values)
- ink-3 `#687182` (labels, muted text, placeholders)
- ink-4 `#7F8899` (second line of two-tone headings)

### Lines and Washes

- line `#E4E7EC` (hairline borders), line-soft `#F0F2F5` (row dividers), line-strong `#CFD4DC` (fields, outlined buttons)
- wash-row `#F7F8FA` (row hover), wash-well `#F4F5F7` (search field, segmented track), wash-hover `#F3F4F6` (ghost hover)

### Accent and Status

- accent `#5B4FD6` (violet)
- broken `#CF3A1D`
- redirect `#2E66E6`

### Silk

- `#D9DDE3 → #8C94A1 → #2A2F3B → #0B0D12` (`--silk-1` to `--silk-4`), so threads fade from light silver into the ink black of the logo and buttons. It's used only for the landing silk, the share image (`public/og.png`), and the 2px loading line (`.loader-sweep`).
- The landing silk draws its main bundle at 85% opacity and its back bundle at 40%.

## Typography

- Instrument Sans 400, 500, and 600 from Google Fonts, loaded in `index.html`, with system-ui as the fallback.
- Landing: headline `clamp(32px, 3.2vw, 46px)` at -0.03em, body 17px, spec heading `clamp(24px, 2.2vw, 30px)`.
- App: status codes are 26px in the detail panel and 24px in the sheet, both 500.
- `text-xs` and `text-sm` have fixed line heights, so text that overrides their size keeps the line of the step it's based on.
- Wordmark: "krawly" in 600 at -0.045em (21px on the landing header, 15px in the app bar).

## Map

Sizes are in map units, which are pixels at a zoom of 1.

### Nodes

| Status | Glyph |
| --- | --- |
| healthy | solid `#2B3140` |
| broken | solid broken |
| redirect | white with a 1.6 redirect ring |
| fetching | white with a 1.4 accent ring, and an accent pulse travelling down its incoming link |
| queued, skipped, blocked | white with a 1.2 `#9AA2B1` ring |

- Every node settles at a radius of 4 (`NODE_R`). Queued and fetching ones wait at 85% of it, except that a page being checked again keeps its full size until its answer settles in.
- Redirects and broken pages paint last, so a neighbour never covers a problem.
- The start page carries a thin ink ring at 22% opacity, radius 9.

### Links and Selection

- Links are `#CDD1D7` and 1 wide, each with the same slight bow, ending in a solid `#A9AFB9` arrowhead.
- The selected page has accent rings, and its trail is accent and 1.5 wide.
- While a page is selected, everything off its trail drops to 42% opacity (`DIM_UNSELECTED`). Pages outside the active filters drop to 16% (`DIM_FILTERED`).

### Layout

- Rings for a small site sit at 125, 210, and 282 from the start page, stretched up to 1.75× sideways on landscape canvases.
- Crowded rings grow until neighbours are 12 apart, and rings stay at least 60 apart.
- The first branch is centred due east and the rest follow clockwise.
- The dot grid is spaced at 22, and doubles when zooming out would bring the dots under 14px apart.

### Labels

- Labels are Instrument Sans 500 in ink-2 on a canvas-colored halo, at 11.5px on screen (10.4px in the landing demo). They sit on the side facing the start page. The gap beside one scales with it, so zooming in never runs a node into its label.
- The start page's label is 600 ink, below and to the right of its ring, between its first two branches. It shows the host, or the path when a crawl starts below the root.
- The first ring is labeled while it has 12 pages or fewer (`MAX_SECTION_LABELS`), and any other page while hovered.
- Paths over 28 characters are shortened, to "…/last-segment" when they have more than one segment (`shortPath`).

Where labels compete for room:

- A label that would overlap another is left out. A hovered label wins, then the start page's unless a filter has dimmed it, then the brightest.
- The start page's label is shortened with "…" where it would pass the visible map's right edge, which is the side panel's edge when that's open. It's left out while the view has pushed it past another edge.
- Checking pages again never changes a label. Labels keep clear of each page's settled size (`labelClearance`), not the size it has as an answer eases in.
- Labels give way to pages only once the crawl ends, since pages keep sliding under them until then. The start page's is shortened before the first page in its way, and any label that would still cover one, even with just its halo, is left out, unless a hover brings it up whole.

## Logo and Icons

- The mark (`components/Brand/KrawlyMark.tsx`) is a hexagonal web on a 48-unit grid: six spokes from a centre node, an outer ring, and an inner ring, each thread sagging toward the centre. The inner ring stays at every size, so the mark never reads as a cube.
- The favicon (`public/favicon.svg`) is its own cut of the mark, heavier and with a deeper sag, in white on a rounded ink tile. `public/apple-touch-icon.png` is the same cut on a square tile, since iOS rounds the corners itself. Redraw both by hand when the mark changes.
- Icons (`components/UI/Icon.tsx`) are drawn on a 16-unit grid at stroke 1.5, except share, external, and more, whose small shapes read better heavier.

## Animation

- The house easing is `ease-quart`, `cubic-bezier(0.25, 1, 0.5, 1)`. Hover and color transitions run 200ms, the detail panel and sheet slide over 300ms, and menus open with a 150ms drop and fade.
- **Map and landing demo** (`MOTION` in `render/motion.ts`): links grow over 280ms, nodes pop in over 220ms and settle over 240ms, problem pages send out a 900ms ripple, and labels fade in over 300ms.
- **Live map only** (`graph/mapScene.ts`): changes to the selection, filters, and hover ease over 200ms, and nodes ease to new positions over 450ms. Pages found together appear 18ms apart, within 420ms in all. The fetch pulse loops every 900ms.
- **Map view** (`hooks/useCrawlMap.ts`): it eases over 450ms, or 250ms for the zoom buttons.
- **Landing page:** the silk sways on a 9-second cycle at 30 frames a second. The demo loops 7 seconds after each crawl ends, fading out over the last 700ms.
- **Loading line:** one sweep takes 2.4 seconds.
