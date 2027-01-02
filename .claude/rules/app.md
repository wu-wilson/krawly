---
paths:
  - "client/public/robots.txt"
  - "client/src/App.tsx"
  - "client/src/components/App/*"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useUrlSync.ts"
  - "client/src/store/*.ts"
  - "client/src/utils/export.ts"
---

# The App

Everything that shows once a crawl starts, apart from the map, the report, and the details, which have their own rules.

## The Two Views

Both views stay mounted, so the map's layout and the table's scroll survive a switch. It's instant, with no cross-fade. The inactive view is `invisible`, which also takes it out of the tab order and the accessibility tree. The details are hidden with the map rather than unmounted, so they come back as they were.

- `GraphView` is keyed by the start address. Without that, Crawl whole site would leave the old crawl's pages on the map, since it replaces a crawl that's still on screen.
- The report scrolls inside a container in `App.tsx`. Its sticky header and rows would cover that container's focus ring, so an element beside the report draws it instead, hidden until `peer-focus-visible:` shows it.

## The URL

The URL holds the crawl's address, the view, and the filters, so a link shares all three. `useUrlSync` mirrors them from the store's `selectUrlSearch`, which the share link uses too, so nothing else should write history. A write the browser refuses for coming too soon is dropped, since the next one covers the whole state.

- On load, the store restores the view and filters (`store/urlState.ts`), but only when the URL has a crawl address too, since they belong to that crawl. `useLandingHandoff` starts it without showing the landing page first, and only once, though Strict Mode runs effects twice in development.
- Changing the value of a view or filter, such as `styles` for stylesheets, breaks links people already have.
- `robots.txt` blocks crawlers from every query-string URL. `?u=` starts a crawl on load, so a bot rendering a shared link would send real proxy traffic to someone else's site, and no param leads to distinct content worth indexing.

## Filters and Exports

Filtering and counting are pure helpers in `store/filters.ts`. Exports go through them too, so a file holds only the pages that pass the filters, and JSON only the edges between them. The CSV's Linked from column still lists every page that links to a row, including ones the filters hide.

Each file's blob URL is revoked in a `setTimeout`, because revoking it right after the click can cancel the download in some browsers.

## Bars

- **Top bar:** below 1280px inside the safe-area insets, the mark stands in for the logo and the host sits over the status sentence, since tablets would cut a long host short if the two shared a line. Below `lg`, Retry broken links shows only its icon, and so does Export beside it, so the status sentence keeps its room (`iconOnlyBelowLg` on `Button`). Below `sm` the actions move into a "more" menu, the Graph/Report switch moves to the row below, and a copied share link is confirmed in place of the status sentence. The host is cut short before the status sentence is.
- **The top bar's focus:** Pause and Resume share one button to keep focus. When a crawl ends, focus on its controls moves to Share. Retry broken links hands focus to Pause, then gets it back when the recheck ends, or Share does if nothing is broken any more. Each move has to be decided as the status changes, before the controls unmount.
- **Filters:** from `sm` up, the tabs and the type select scroll sideways if space runs out. Below `sm`, one native select replaces the tabs, and there are no type or search controls. So when a shared link brings those filters, a row names them with a Clear button, which sends focus to `<main>` as it's pressed.
- **Notice:** the bar under the filters holds the notes on what the crawl covers. The page limit's note shares a line with the other one where they fit, and a long path is shortened the way the map's labels are, so the bar stays short on phones.

## Empty and Failed Screens

An empty broken, redirects, or slow list says there are none only once the crawl has finished. Until then it says "yet", and a stopped crawl says some could have been missed. It goes by `endReason`, which a recheck leaves alone, since it checks no new pages.

When the start page itself fails, the filters and view switch disappear, and an empty state offers Try again and Change address. If the address had a path and the site's home page could still load, it offers Crawl whole site too (`wholeSiteChance.ts`):

- After a 4xx, or a redirect that leads nowhere, it's the main action, since trying again would get the same answer.
- After a 429, a 5xx, a bot check, a timeout, or an error in Krawly's own code, the trouble may pass or cover the whole site, so Try again stays the main one, even if the address redirected first.
- When the site or Krawly's proxy can't be reached, or a redirect already led to the home page, it isn't offered.

Crawl whole site starts from the home page of the host the section landed on. If the start page failed, it uses the typed address's host instead, since the redirect may have gone to a site the visitor never meant, such as a sign-in page.

On phones, three actions don't fit on one line, so the main one gets a row above the other two. Empty states centre with auto margins, so one taller than its space scrolls instead of being cut at both ends.

`EmptyState` sends focus to `<main>` when it replaces the focused control, or when its own action removes it. It does this from a layout effect, whose cleanup runs before the element is gone.

## The Page

- **Opening:** the app usually fits the screen without scrolling, so the page returns to the top as it opens, or its header could be stuck above the screen.
- **Focus:** starting a crawl from the landing page and going back with the home button both leave keyboard focus on `<body>`, since each swaps the whole screen and Tab should start again from the top.
- **Short screens:** at 400% zoom, the notes can fill the screen on their own. So `<main>` keeps at least 176px, enough for the details to show a page's status, and the page scrolls to reach it. From `sm` up, touch screens go without that minimum (`sm:coarse:min-h-0`), so the page doesn't scroll on most phones turned sideways.
