---
paths:
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/render/*.ts"
  - "client/src/graph/*.ts"
  - "client/src/hooks/useCrawlMap.ts"
  - "client/src/hooks/useFrameLoop.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/components/UI/styles.ts"
  - "client/src/components/Landing/demoCrawl.ts"
  - "client/src/components/Landing/layout.ts"
  - "client/src/components/Landing/silkPaths.ts"
---

# Styling

Reach for the primitives in `components/UI/` (`Button` and `ButtonLink`, `SegmentedControl`, `FilterTabs`, `SearchField`, `Select`, `Menu`, `Disclosure`, `Icon`) before writing new controls, so every screen and the landing demo stay consistent.

## Theming
- All colors must use Tailwind's semantic tokens, listed in the design-tokens skill along with the few colors that have no utility. Never hardcode hex values in component files.
- Light theme only — no theme toggle. Never use Tailwind `dark:` prefixes or `data-theme` attributes.
- One typeface (`font-sans`). Use `tabular-nums` for counts, codes, and times. No monospace.
- Two parts of Tailwind's reset are undone with `revert` in `index.css`: buttons leave it to the browser whether they inherit `tabular-nums`, and an open select's options keep the browser's padding.

## Visual Language
- Editorial and quiet: hairline (1px) borders separate regions; shadows are soft and rare. The tokens are `shadow-window` (the landing demo), `shadow-menu` (dropdowns), `shadow-panel` and `shadow-sheet` (detail panel and sheet), `shadow-field` (the landing address field), `shadow-segment` (the chosen segment), and `shadow-focus` / `shadow-error` (the glow around a focused text field, red while it’s invalid).
- Corners stay small, 8px at most: `rounded-lg` (8px) for the demo window, menus, the touch zoom group, and 44px touch buttons; 7px for the segmented track and boxed select; 6px (`rounded-md`) for buttons and fields; 5px for small controls and the button inside the landing address field. The detail sheet's 12px top corners (`rounded-t-xl`) are the one exception. Never `rounded-full` on controls, and no pills, heavily rounded floating cards, or glassmorphism.
- Small, precise type. App UI text runs 12 to 15px, apart from the detail panel's larger status codes. Nothing primary goes below 12px; secondary hints such as a keyboard shortcut can be smaller. A ghost button is padded tighter than a filled one, and the details' close button reaches into the header's padding, so their label or icon lines up with nearby text.
- Status is a colored code followed by its reason in a neutral ink (`ink` in the details, `ink-2` in the report table, `ink-3` on the report list's second line), as in "404 Not Found": `text-broken` for broken pages, `text-redirect` for redirects, ink for success (muted to `text-ink-3` in the details' link lists), `text-ink-3` while waiting or unchecked. Use `describeStatus` from `engine/statusText.ts` and `TONE_CLASS` from `components/Detail/StatusCode.tsx` rather than mapping statuses yourself. Never use colored dots, badges, or pills for status, and never color alone in text: always pair it with a code or a reason. On the map, where healthy and broken pages share a solid glyph, the details, the report, and the Broken filter carry the difference.
- Selection is never an underline: segmented controls lift the chosen segment onto white, filter tabs set the active tab in ink, and the selected report row takes the accent.

## Interactive States
- Every clickable element has a hover state, a keyboard focus outline, and a color transition (`HOVER_TRANSITION`, which leaves the outline out so it shows at once). `hover:` applies only where a fine pointer can hover (redefined in `index.css`), so a tap doesn't leave a control looking hovered; text fields show hover only while unfocused (`hover:not-focus-within:`). Use `FOCUS_RING` from `components/UI/styles.ts` (a 2px accent outline outside the element), or `FOCUS_RING_INSET` for controls that fill their container edge to edge, where an outside ring would be clipped or covered by a neighbor (report list rows, menu items, segments, zoom buttons). A report table row draws the same ring on itself through `has-focus-visible:`, since its button stretches over the whole row. An outside ring needs 4px of room inside a scroll container: the filter bar's tab group pads itself, the details and report leave that room with their content padding, and the details and the page keep 4px of scroll padding, so Tab never scrolls a ring past the edge. Text fields show focus with an ink border and `shadow-focus`, and use `focus:outline-hidden` so forced colors, where neither shows, still outline the focused one. Forced colors also underline a pressed control (`index.css`) and outline a primary button, since the fills that set them apart are gone. Shared class strings (`TEXT_LINK`, `BLEED_ROW`, `DIVIDER`, `DOT_GRID`) and `rowBackground` (a list row's selected or hover wash) live in the same file. Don't stack offset utilities to override one: Tailwind resolves conflicts by stylesheet order, not class order.
- Keyboard focus never drops to the page when the control holding it goes away; `<main>` has `tabIndex={-1}` to catch it. `EmptyState` sends it there when it replaces the focused control or its own action removes it (from a layout effect, whose cleanup runs before the element is gone), and so does the phone filters' Clear button. Pause and Resume share one button to keep focus, and when a crawl ends, focus on its controls moves to Share, which has to be decided as the status changes, before they unmount.
- The details take focus when a page opens, even one they already show, and give it back on closing, or to `<main>` when it can't go back. Their container takes it rather than a button, so a click on the map shows no ring.
- A menu closes when focus leaves it by any route, and when its items change while it's open, so a tap meant for one can't land on another. It calls `preventDefault()` on the Escape it handles, and the details ignore an Escape marked that way, so one press doesn't close both.
- Hover, a text field's focus, selection, panels, and the map ease. Content that appears or disappears (disclosures, closing menus) switches instantly.

## Animation
- Animation is a first-class concern. Motion stays inside the product, with no page-load entrance animations.
- Name programmatic timings as constants next to the code that uses them, and keep a timer that has to match a CSS transition in step with it (`SLIDE_MS` and the slide's `duration-*` class in `components/Detail/DetailPanel.tsx`, `LANDING_FADE_MS` in `hooks/useLandingHandoff.ts` and the fade in `components/Landing/LandingPage.tsx`). The details are laid out off screen before they open (`flushLayout`), or the first slide would have nowhere to start. The design-tokens skill lists the easing, the map's timings, and the files they live in.
- Prefer `transform` and `opacity` for animations — they are GPU-accelerated and won't trigger layout recalculation.
- Use CSS `@keyframes` for continuous loops (the silk loading line) and pause them while hidden, so they stop repainting, and CSS `transition` for state changes (hover, panel slide). Only Canvas and values CSS can't animate, such as the landing silk's sway, are animated in script. `.loader-sweep` is in the `components` layer so utilities, such as the one that pauses it, can override it.
- Respect `prefers-reduced-motion` (in code, `useMediaQuery(REDUCED_MOTION_QUERY)` while rendering and `prefersReducedMotion()` elsewhere): the landing demo shows its finished map, the silk holds still, the loading line stops sweeping, the landing page stays until the app takes over instead of leaving a blank screen, the map's view moves without easing or momentum, and transitions and smooth scrolling are turned off.
