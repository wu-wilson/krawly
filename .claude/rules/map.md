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

The map is a radial tree. Each branch's share of the circle is proportional to the leaf pages under it, with children in the order they joined the map. Only parent to child links are drawn, and the rest appear under "Linked from" in the details. The design-tokens skill lists its sizes, colors, and timings.

It's built in three layers, each pure where it can be:

- **`render/`** draws one `GraphFrame` on a canvas (`drawFrame.ts`) and places labels (`labels.ts`). It knows nothing about crawls, so the landing demo uses it too.
- **`graph/`** places the nodes (`layout.ts`), tracks each one's animation and builds frames from it (`mapScene.ts`), and eases and coasts the view (`viewMotion.ts`). The view's math is in `viewMath.ts`.
- **`hooks/`** connects it to the page. `useCrawlMap.ts` follows the store, moves the view, and draws only while something is moving. `useMapGestures.ts` turns pointer and wheel input into gestures. `useCanvasSurface.ts` matches a canvas to its box and pixel density, and repaints right after a resize or once the browser hands back a canvas it lost, since both clear it.

The scene only ever adds pages, so `GraphView` is keyed by the start address. Crawl whole site replaces a crawl that's still on screen, and it gets a fresh map.

## The View

- The map fits itself to the visible area until the visitor pans or zooms, and the fit button turns that back on. A fit never goes past 1.1 scale, so ultrawide screens get a comfortable map, or below 0.68 (`FIT_FLOOR`), where it centres on the start page instead.
- Fitting leaves out the area the details cover and keeps the selected page in view, and the zoom controls stay clear of the details too. The sheet covers at most 60% of the map's height (`MAX_SHEET_SHARE`), so short screens always show a strip of map.
- Once someone has moved the map, turning a phone or resizing the window keeps their zoom and whatever was in the middle of the visible area. If that would leave no page on screen, the map fits itself again.
- The zoom buttons step from where a running zoom is heading, so quick clicks each count in full.
- Hover is tested again on every frame, so the label and cursor follow the page under a still mouse as the map eases or zooms. Dragging clears it until the mouse next moves on its own.
- Hiding the map stops the drawing but keeps the layout current. It also finishes any ease or fling, and a press released while the map is hidden does nothing.

## Labels

- A label that would overlap another is left out. A hovered label wins, then the start page's unless a filter has dimmed it, then the brightest.
- The start page's label is shortened with "…" where it would pass the visible map's right edge, which is the side panel's edge when that's open. It's left out while the view has pushed it past another edge.
- Checking pages again never changes a label. Labels keep clear of each page's settled size (`labelClearance`), not the size it has as an answer eases in.
- Labels give way to pages only once the crawl ends, since pages keep sliding under them until then. The start page's is shortened before the first page in its way, and any label that would still cover one, even with just its halo, is left out, unless a hover brings it up whole.

## Gestures

Dragging pans with momentum, two fingers pinch and pan, the wheel zooms around the cursor, and a tap or click selects.

- Only the primary mouse button pans, and movement under 6px still counts as a tap. A press that catches a coasting map holds it rather than selecting.
- A finger selects a page within 18px, a mouse within 8px.
- When a tap opens, switches, or closes the details, the map moves, so a second tap would land on a different page. One within 500ms and 6px (24px for a finger) does nothing, though it can still start a drag. If the details or the zoom buttons are under the pointer by then, "Double Taps" in `component-patterns.md` covers it.
- That second tap still counts if it lands on a page that hasn't moved on screen since the first, because pages on a big map can be closer together than two taps of a finger.
- One wheel event zooms by about 28% at most, to keep Ctrl with a mouse wheel usable. Mostly sideways swipes are ignored, so they don't turn off fitting.
- Trackpad pinches zoom like a wheel. Safari also sends its own pinch events, which are ignored when the same pinch arrives as pointer or Ctrl-wheel events, so it doesn't zoom twice.

A canvas that handles its own gestures needs these too:

- `touch-none` (`touch-action: none`), or the browser runs its own gestures in parallel: a pinch zooms the page and a one-finger drag scrolls it. Once the page itself is zoomed in (`usePageZoomed`), it switches to `touch-manipulation` and fingers move the page instead of the map. Otherwise a map that fills the zoomed view would leave no way to move on or zoom back out.
- `select-none [-webkit-touch-callout:none]` and an `onContextMenu` that prevents the default, if it shouldn't open the system's long-press or right-click menu.
- `setPointerCapture`, with `onPointerCancel` ending the gesture, since iOS Safari takes touches over for system gestures.
- Wheel listeners attached in `useEffect` with `{ passive: false }`. React attaches `onWheel` as passive, so `preventDefault()` inside it is ignored and a trackpad pinch would zoom the page too.

## Animation Loops

These cover the landing page's demo and silk as well as the map.

- Use `requestAnimationFrame`, never `setInterval`, and stop the loop when nothing is animating or the element is off screen. `useFrameLoop.ts` handles the second.
- Cap each step at `MAX_STEP_MS`, so a stalled frame or background tab resumes instead of jumping.
- Clean up frames, observers, and listeners in the `useEffect` cleanup, and reset stored frame ids there too. Strict Mode mounts effects twice in development, and a stale id stops later draws from being scheduled.
- With reduced motion on, the map's view, pages, and links reach their spots at once, with no momentum, pulses, or ripples, while labels, filters, and the selection still fade. Pages and links get their progress from `moveProgress`, which is already done with the setting on. The demo shows its finished map, and the silk holds still.
