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
