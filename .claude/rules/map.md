---
paths:
  - "client/src/graph/*.ts"
  - "client/src/render/*.ts"
  - "client/src/components/Graph/*.tsx"
  - "client/src/components/Landing/DemoWindow.tsx"
  - "client/src/components/Landing/Silk.tsx"
  - "client/src/components/Landing/demoCrawl.ts"
  - "client/src/components/Landing/silkPaths.ts"
  - "client/src/hooks/useCanvasSurface.ts"
  - "client/src/hooks/useCrawlMap.ts"
  - "client/src/hooks/useFrameLoop.ts"
  - "client/src/hooks/useMapGestures.ts"
  - "client/src/hooks/usePageZoomed.ts"
---

# The Map

The map is a radial tree, drawn on a canvas rather than in SVG so 200 animated nodes stay smooth. Each branch's share of the circle is proportional to the leaf pages under it, with children in the order they joined the map. The first branch points due east and the rest follow clockwise, which leaves the start page's label a gap between the first two.

It's built in three layers, each pure where it can be:

- **`render/`** draws one `GraphFrame` on a canvas, leaving out the labels that don't fit (`drawFrame.ts`). It knows nothing about crawls, so the landing demo uses it too.
- **`graph/`** places the nodes, tracks each one's animation and builds frames from it (`mapScene.ts`), and eases and coasts the view (`viewMotion.ts`). A scene only ever adds pages, since `App.tsx` gives each crawl its own `GraphView`.
- **`hooks/`** connects it to the page. `useCrawlMap.ts` follows the store, moves the view, and draws only while something is moving. `useMapGestures.ts` turns pointer and wheel input into gestures.

`useCanvasSurface.ts` matches a canvas to its box and pixel density. It repaints right after a resize or once the browser hands back a canvas it lost, since both clear it, and as each font file loads, so no label stays in the fallback font. Safari never fires `loadingdone`, so one listener for the whole app waits on each face's `loaded` promise and tells the canvases on screen. A canvas can't wait on it itself, since a face no page needs never settles and would keep every old canvas in memory.

## Pages and Links

- Healthy and broken pages share a solid glyph and differ only in color, so the details, the report, and the Broken filter carry the difference.
- Redirects and broken pages paint last, so a neighbour never covers a problem.
- A page being checked again keeps its full size until its new answer settles in, while one waiting for its first is drawn smaller.
- The map draws only parent to child links, and the rest appear under "Linked from" in the details.

## The View

- The map fits itself to the area the details leave uncovered until the visitor pans or zooms, and the fit button turns that back on. A fit never goes past 1.1 scale, so ultrawide screens get a comfortable map, or below 0.68 (`FIT_FLOOR`), where it centres on the start page to stay steady as pages join, and moves off it only as far as it takes to show every page across or down. The landing demo never draws below that either, so it crops the outer rings when they can't fit.
- A fit keeps the selected page in view, though the zoom buttons can cover it. It centres on that page only when the map can't fit across or down and the page would be within 40px of that edge (`IN_VIEW_MARGIN`), since centring a map that does fit would push other pages off screen. The zoom buttons stay clear of the details.
- Once someone has moved the map, turning a phone or resizing the window keeps their zoom and whatever was in the middle of the visible area. If that would leave no page on screen, the map fits itself again.
- The zoom buttons step from where a running zoom is heading, so quick clicks each count in full.
- Hover is tested again on every frame, so the label and cursor follow the page under a still mouse as the map eases or zooms. Dragging clears it until the mouse next moves on its own.
- While it's hidden, the map stops drawing but keeps its layout current. Hiding it finishes any ease or fling, and a press released while it's hidden does nothing.

## Labels

- Besides the start page, the first ring is labeled while it's small (`MAX_FIRST_RING_LABELS`), and any other page only while hovered.
- Labels and the gap beside them stay one size on screen, whatever the zoom or the browser's font size, so zooming in never runs a page into its label. They sit on the side facing the start page.
- A label that would overlap another is left out. A hovered label wins, then the start page's unless a filter has dimmed it, then the brightest.
- The start page's label is shortened with "…" where it would pass the visible map's right edge, which is the side panel's edge when that's open. It's left out while the view has pushed it past another edge.
- Checking pages again never changes a label. Labels keep clear of each page's settled size (`labelClearance`), not the size it has as an answer eases in.
- Labels give way to pages only once the crawl ends, since pages keep sliding under them until then. The start page's is shortened before the first page in its way, and any label that would still cover one, even with just its halo, is left out, unless a hover brings it up whole.

## Gestures

Dragging pans with momentum, two fingers pinch and pan, the wheel zooms around the cursor, and a tap or click selects.

- Only the primary mouse button pans, and movement under 6px still counts as a tap. A press that catches a coasting map holds it rather than selecting.
- A finger selects a page within 18px, a mouse within 8px.
- When a tap opens, switches, or closes the details, the map moves, so a second tap would land on a different page. One within 500ms and 6px (24px for a finger) does nothing, though it can still start a drag. If the details or the zoom buttons are under the pointer by then, "Double Taps" in `interaction.md` covers it.
- That second tap still counts if it lands on a page that hasn't moved on screen since the first, because pages on a big map can be closer together than two taps of a finger.
- One wheel event zooms by about 28% at most, to keep Ctrl with a mouse wheel usable. Mostly sideways swipes are ignored, so they don't turn off fitting.
- Trackpad pinches zoom like a wheel. Safari also sends its own pinch events, which are ignored when the same pinch arrives as pointer or Ctrl-wheel events, so it doesn't zoom twice.

A canvas that handles its own gestures needs these, on top of "Dragging" in `interaction.md`:

- Once the page itself is zoomed in (`usePageZoomed`), `touch-none` switches to `touch-manipulation` and fingers, trackpads, and wheels move the page instead of the map. Otherwise a map that fills the zoomed view would leave no way to move on or zoom back out. A gesture that starts on a zoomed page belongs to the page until it ends, or a pinch out that carries on past normal size would shrink the map. The wheel tells by `cancelable`, which turns false for the rest of a gesture once its first event isn't prevented.
- `select-none [-webkit-touch-callout:none]` and an `onContextMenu` that prevents the default, if it shouldn't open the system's long-press or right-click menu.
- Wheel listeners attached in `useEffect` with `{ passive: false }`. React attaches `onWheel` as passive, so `preventDefault()` inside it is ignored and a trackpad pinch would zoom the page too.

## Animation Loops

These cover the landing page's demo and silk as well as the map.

- Use `requestAnimationFrame`, never `setInterval`, and stop the loop when nothing is animating or the element is off screen. `useFrameLoop.ts` handles the second.
- Cap each step at `MAX_STEP_MS`, so a stalled frame or background tab resumes instead of jumping.
- With reduced motion on, the map's view, pages, and links reach their spots at once, with no momentum, pulses, or ripples, while labels, filters, and the selection still fade. Pages and links get their progress from `moveProgress`, which is already done with the setting on, and pulses and ripples check `prefersReducedMotion()`. The demo shows its finished map, and the silk holds still.
