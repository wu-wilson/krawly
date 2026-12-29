---
paths:
  - "client/src/**/*.tsx"
  - "client/src/**/*.ts"
---

# Component Patterns

## State

Use `useState` for local UI state, like hover, open or closed, and input values. State that components share goes in the Zustand store: crawl data, filters, the current view, and the selection.

The store batches a crawl's updates with `queueMicrotask`. Mutations happen in place on its Maps, then a single flush copies `nodes` and refreshes `stats`, which stays the same object until a count changes. `edges` is never copied, since a new edge always updates a node too, so a component that selects the whole Map won't see new ones.

`nodes` changes on every flush during a crawl, so select narrowly:

- Prefer a primitive or a stable object (`s.stats`, `selectRoot`, `selectRootFailed`, `selectNoMatches`, `s.nodes.get(id)`) over the whole Map.
- For a handful of nodes or edges, select just those with `useShallow`, as `LinkRows` and `PathTrail` do. Edges are keyed by the two pages they join (`edgeKey`), so finding one doesn't mean searching tens of thousands.
- Use `useCrawlHosts`, `useStatusLine`, and `useCrawlNotes` for the hosts, the status sentence, and the notes on what the crawl covers and leaves out.
- Inside event handlers, read `useCrawlStore.getState()` for anything the component doesn't already select.

Filtering and counting are pure helpers in `store/filters.ts`. Exports go through them too, so a file holds only the pages that pass the filters, and JSON only the edges between them. The CSV's Linked from column still lists every page that links to a row, including ones the filters hide. Each file's blob URL is revoked in a `setTimeout`, because revoking it right after the click can cancel the download in some browsers.

## The URL

The URL holds the crawl's address, the view, and the filters, so a link shares all three. `useUrlSync` mirrors them from the store's `selectUrlSearch`, which the share link uses too, so nothing else should write history. A write the browser refuses for coming too soon is dropped, since the next one covers the whole state.

On load, the store restores the view and filters from the URL (`utils/urlState.ts`), but only when it has a crawl address too, since they belong to the shared crawl. `useLandingHandoff` starts that crawl in a layout effect, so the landing page never flashes, and only once, though Strict Mode runs effects twice in development.

Changing the value of a view or filter, such as `styles` for stylesheets, breaks links people already have.

## Recent Crawls

The last five sites crawled are kept in `localStorage` (`utils/recentCrawls.ts`), one entry per host, each with the address as it was crawled and when that crawl started. They never leave the browser, so keep them out of the URL, exports, requests, and logs.

A crawl is saved once its start page answers, even with an error like a 404, so an address that never answers isn't saved. Anything saved that doesn't fit is dropped as it's read. The list is read again just before each write, so tabs keep each other's crawls unless two save at almost the same moment. Storage can be blocked or full, which must never break a crawl or the page.

The landing page's address field shows them in a menu (`components/Landing/RecentCrawls.tsx`, with its state and keys in `hooks/useRecentMenu.ts`). It opens when someone clicks, taps, or tabs into the empty field or presses Arrow Down there, never because code moved focus, and reads the list again each time. A tap outside closes it, but a scroll doesn't, so every row can be reached on a short screen. With nothing saved, the field is a plain text field. Removing a row drops whatever is saved for its host, even a newer crawl from another tab.

To screen readers it's a combobox with a grid, since a menu item or a listbox option can't hold a second button. The arrow keys move by row and column, which puts Clear all above the first row's x. They leave focus in the field and point `aria-activedescendant` at the active button, so typing still lands in the field. Clicking or tapping in the menu keeps focus in the field too, because the menu closes when focus is lost. A screen reader can put focus on a button directly, and the next arrow key, Escape, or removal returns it.

## Copy

Wording about pages lives in `engine/statusText.ts`, and wording for empty and failed screens in `components/App/emptyCopy.ts`. Add to those rather than writing it inline, so the map, details, report, and exports all say the same thing.

"Couldn't check again" isn't part of the reason from `describeStatus`, because the CSV has a column for that reason.

Copy is plain sentences with no em dashes or colons. Krawly is spelled with a K only as the product name, so "crawl" stays "crawl".

After rechecking a single page, the status sentence says "The page is still broken" or "The page couldn't be checked", because "1 page" would read as the site's total. When only some of the pages could be checked, it's kept short enough for both counts to fit on a 320px screen.

## Clipboard

Copy text to the clipboard with `useCopy`. It falls back to `execCommand`, because `navigator.clipboard` is missing in older browsers and on insecure origins. When a copy button has only an icon, a check says it worked, and a note above the button says it didn't.

## Announcements

Screen readers announce changes to a `role="status"` region but not the text it mounts with, so the top bar's crawl region starts empty and fills after `ANNOUNCE_DELAY_MS`. It speaks once per change of state rather than on every page count, for a recheck as well as a crawl.

The landing page's address error remounts on each failed submit, so the same message is announced again.

## Held Keys

Holding a key sends its press again and again, and focus or a button's label can change between one press and the next. So `utils/heldKey.ts` drops any repeat that would act a second time, before a handler or the browser sees it. That covers every control, so don't check `e.repeat` in a component.

- Enter and Escape act once per press. The zoom buttons are the exception, since `data-repeats-while-held` lets a held Enter keep zooming.
- Space and the other keys that type repeat only while focus stays where they were pressed, and only if no handler called `preventDefault()` on that first press. The recent crawls menu relies on that call, since its focus stays in the address field and a held Space would type there once the menu closes.
- Everything else, like the arrow keys, Tab, and Backspace, always repeats.

## Double Taps

Pressing a control can take it away, move it, or cover it, and a double tap's second tap would then press whatever is there instead. So `utils/doubleTap.ts` drops a tap within 350ms and 24px of the last one if it lands on something new and the first control is no longer under the first tap. That covers every link, button, field, and canvas, so don't check for a second tap in a component.

- A press counts or is dropped as a whole. If only its release were dropped, the finger would stay stuck to the map.
- Key presses count, and so do presses from assistive tech. Firefox sends those as a click with a `detail` of 1 and no pointer events, so they look like the end of a dropped press. The guard forgets a dropped press after the same 350ms and 24px, or it would drop them too.
- The map and the report's rows wait 500ms, since what comes next is the map (`data-slow-double-tap`). Keep the rest at 350ms, or Try again pressed again after a quick failure would be dropped.
- Key a list's rows by what they show, not their position. Otherwise the next row reuses the button that was just pressed, and the second tap acts on it too.

## Conditional Styles

Compose conditional styles with template literals, and extract repeated ones into variables at the top of the file.

## The Map

The map is a radial tree. Each branch's share of the circle is proportional to the leaf pages under it, with children in the order they joined the map. Only parent to child links are drawn, and the rest appear under "Linked from" in the details.

It's built in three layers, each pure where it can be:

- **`render/`** draws one `GraphFrame` on a canvas (`drawFrame.ts`) and places labels (`labels.ts`). It knows nothing about crawls, so the landing demo uses it too.
- **`graph/`** places the nodes (`layout.ts`), tracks each one's animation and builds frames from it (`mapScene.ts`), and eases and coasts the view (`viewMotion.ts`). The view's math is in `viewMath.ts`.
- **`hooks/`** connects it to the page. `useCrawlMap.ts` follows the store, moves the view, and draws only while something is moving. `useMapGestures.ts` turns pointer and wheel input into gestures. `useCanvasSurface.ts` matches a canvas to its box and pixel density, and repaints right after a resize or once the browser hands back a canvas it lost, since both clear it.

The scene only ever adds pages, so `GraphView` is keyed by the start address. Crawl whole site replaces a crawl that's still on screen, and it gets a fresh map.

Hover is tested again on every frame, so the label and cursor follow the page under a still mouse as the map eases or zooms. Dragging clears it until the mouse next moves on its own.

The zoom buttons step from where a running zoom is heading, so quick clicks each count in full. Hiding the map finishes any ease or fling, and a press released while it's hidden does nothing.

## Animation Loops

- Use `requestAnimationFrame`, never `setInterval`, and stop the loop when nothing is animating or the element is off screen. `hooks/useFrameLoop.ts` handles the second.
- Cap each step at `MAX_STEP_MS`, so a stalled frame or background tab resumes instead of jumping.
- Clean up frames, observers, and listeners in the `useEffect` cleanup, and reset stored frame ids there too. Strict Mode mounts effects twice in development, and a stale id stops later draws from being scheduled.

## Map Gestures

Dragging pans with momentum, two fingers pinch and pan, the wheel zooms around the cursor, and a tap or click selects.

- Only the primary mouse button pans, and movement under 6px still counts as a tap. A press that catches a coasting map holds it rather than selecting.
- A finger selects a page within 18px, a mouse within 8px.
- When a tap opens, switches, or closes the details, a second one within 500ms and 6px does nothing (24px for a finger). The first one moves the map, so the second would land on a different page. That second press can still start a drag. When the details or the zoom buttons are under the pointer by then, "Double Taps" covers it.
- Pages can be 11px apart on a big map, closer than two taps of a finger. So a second tap still counts if it lands on a page that hasn't moved on screen since the first.
- One wheel event zooms by about 28% at most, to keep Ctrl with a mouse wheel usable. Mostly sideways swipes are ignored, so they don't turn off fitting.
- Trackpad pinches zoom like a wheel. Safari also sends its own pinch events, which are ignored when the same pinch arrives as pointer or Ctrl-wheel events, so it doesn't zoom twice.

A canvas that handles its own gestures needs these too:

- `touch-none` (`touch-action: none`), or the browser runs its own gestures in parallel: a pinch zooms the page and a one-finger drag scrolls it. Once the page itself is zoomed in (`usePageZoomed`), it switches to `touch-manipulation` and fingers move the page instead of the map. Otherwise a map that fills the zoomed view would leave no way to move on or zoom back out.
- `select-none [-webkit-touch-callout:none]` and an `onContextMenu` that prevents the default, if it shouldn't open the system's long-press or right-click menu.
- `setPointerCapture`, with `onPointerCancel` ending the gesture, since iOS Safari takes touches over for system gestures.
- Wheel listeners attached in `useEffect` with `{ passive: false }`. React attaches `onWheel` as passive, so `preventDefault()` inside it is ignored and a trackpad pinch would zoom the page too.
