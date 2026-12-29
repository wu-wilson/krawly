---
paths:
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/components/Landing/layout.ts"
  - "client/src/components/Report/reportRows.ts"
  - "client/src/graph/viewMath.ts"
  - "client/src/hooks/useCrawlMap.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useMapGestures.ts"
  - "client/src/hooks/useMediaQuery.ts"
  - "client/index.html"
---

# Responsive Design

Every screen is designed at three widths: phone (390px), desktop (1440px), and ultrawide (2560px). Check all three before calling a change done.

## Breakpoints

Base styles target the smallest screen, and responsive overrides layer on top. The breakpoints are Tailwind's own, declared in px in `index.css`: `sm` (640px), `md` (768px), `lg` (1024px).

- Layout that switches in script uses the queries in `hooks/useMediaQuery.ts`, which have to stay in step with the CSS. `PHONE_QUERY` stops at 639.98px so it agrees with `max-sm:` at fractional widths.
- Chrome that has to fit the width inside the safe-area insets uses the `@safe-md:` and `@max-safe-md:` container variants (`--container-safe-md` in `index.css`), as the top bar does. They measure the nearest `@container` ancestor, which is the app shell or the landing `<main>`.

## Landing Page

- **Column:** content sits in a 1200px column (`COLUMN` in `components/Landing/layout.ts`). From `sm` up, text is inset (`INSET`) to line up with the demo window's edges, and the header logo is nudged left so its ink, not its viewBox, aligns. The header holds only the logo, since the hero carries the call to action.
- **Address field:** on phones it drops its "https://" prefix, keeps the button inside, and grows so the button is a 44px target. The input and its label fill the field's height, so a press anywhere beside the button starts typing.
- **Recent crawls:** a menu as wide as the address field, which covers what's below it without moving the page. A long address is cut short before the time or the x is. On phones and touch screens, Clear all is 44px tall like the rows, since the first row sits right under it and would cover part of a `tap-area`.
- **Footer:** a bar the same height as the header. Where its sentence and link don't fit on one line, they stack and the bar grows.

### Demo Window

The window is decoration, so it's `inert`, and a hidden sentence describes it to screen readers. On phones the top bar keeps only Share, and the filter row keeps All, Broken, and Redirects.

Phones play a compact crawl, round and two rings deep, so the square window shows the whole map. The map never draws below the app's fit floor (see Graph View), so it crops the outer rings when it can't fit.

The sample crawl's few problems are placed by hand (`HUBS` in `components/Landing/demoCrawl.ts`). All but one are within two rings so the compact crawl keeps them, and broken pages have no children, since Krawly doesn't read their links. Its response times are set so that about one page in seven is slow.

### Silk

The silk is pinned to the demo window's top-right and bottom-left corners at a fixed size, and fades out about 240px past the window, so ultrawide screens see it dissolve rather than stretch. The lower half is the upper one turned around and slid left, so its deep curve sits beside the spec list. Its wrapper has no z-index, since one would lift the silk above the window and the hero's text.

Narrower screens adjust it in `index.css` (`.silk-upper` and `.silk-lower`):

- Below 1132px, each half fades out as it nears the window.
- Below `md` inside the safe-area insets, it's drawn at 60% scale to stay clear of the hero's text. The upper half also sits 28px lower, clear of the hero's sample links where they wrap, and its fade moves up by as much so it still ends at the window's top edge.

## App Chrome

- **Top bar:** the logo, the site's host, and a plain status sentence on the left, then the Graph/Report switch and the crawl's actions on the right (Pause and Stop while running, Resume and Stop while paused, Export and Share when done, after Check broken again if anything is broken). The silk loading line runs along its bottom edge during a crawl or a recheck.
- **Narrower top bar:** below `lg`, Check broken again shows only its icon, and so does Export beside it, so the status sentence keeps its room (`iconOnlyBelowLg` on `Button`). Below `md` the mark stands in for the logo, and the host sits over the status sentence. Below `sm` the actions move into a "more" menu, the switch moves to the row below, and a copied share link is confirmed in place of the status sentence. The host is cut short before the status sentence is.
- **Filter bar (`sm` and up):** the status tabs with their counts, the type select, and the search field, which `/` focuses while the bar is showing. The tabs and type select scroll sideways if space runs out.
- **Phone controls (below `sm`):** the Graph/Report switch and one native select for the status filter, with counts. Phones have no type or search controls, so when a shared link brings those filters, a row below names them with a Clear button.
- **Notice:** a bar under the filters that says when a crawl covers only one section of the site, with a Crawl whole site button, or covers the whole site because the section's address redirected. It also says when a crawl hits its page limit, and that note shares a line with either of the others where they fit. A long path is shortened the way the map's labels are, so the bar stays short on phones.

## Views

Switching between the graph and the report is instant, with no cross-fade. Both stay mounted so the map's layout and the table's scroll survive a switch. The inactive one is `invisible`, which also takes it out of the tab order and the accessibility tree. While hidden, the report stops following the crawl, and the map stops drawing but keeps its layout current. The details are hidden with the map rather than unmounted, so they come back as they were.

### Graph View

The canvas fills the area below the chrome, with zoom controls (zoom out, zoom in, fit) in its bottom-right corner, clear of an open panel or sheet.

The map fits itself to the visible area until the visitor pans or zooms, and the fit button turns that back on. It never grows past 1.1 scale, so ultrawide screens get a comfortable map, and never shrinks below 0.68 (`FIT_FLOOR` in `graph/viewMath.ts`), past which it centres on the start page. Fitting leaves out the area the details cover and keeps the selected page in view.

Once someone has moved the map, turning a phone or resizing the window keeps their zoom and whatever was in the middle of the visible area. If that would leave no page on screen, the map fits itself again.

### Details

The details are a side panel from `lg` up, and on short landscape screens where a sheet would cover the map. Otherwise they're a bottom sheet with a drag handle (`PANEL_QUERY` in `components/Detail/DetailPanel.tsx`).

- Both are one container, so crossing the breakpoint keeps focus, scroll, and open disclosures.
- On short screens the sheet stops at 60% of the map's height (`MAX_SHEET_SHARE` in `graph/viewMath.ts`), so a strip of map always shows.
- Dragging the handle down closes the sheet, judged by where the pointer lifts, since a quick flick can end before its last move renders.
- Its buttons are 44px and its path-trail rows 32px in the sheet and on touch screens.
- Once a crawl or a recheck is over, a broken page's actions start with Check again, and Copy URL shrinks to its icon. At 44px, the three tighten up where they have less than 320px, so they stay on one line. Less padding is enough for the side panel (`TIGHT_BUTTON` in `components/Detail/DetailActions.tsx`), but 320px phones need smaller gaps between them too (`TIGHT_ROW`).
- A page's own address stops at six lines, which keeps the status on screen. The ones it redirects to wrap in full, and so do links to pages the crawl didn't include, since they may appear nowhere else and a touch screen can't hover to read the rest.
- In a broken page's details, a page under "Linked from" has a second line quoting its link and counting any others to the same place (“Webhooks” and 2 more). Long words are cut short before the count is, as in the report. Both use `CountedLine`, whose `dir="auto"` makes Arabic or Hebrew lose its end rather than its start.
- Everything but the actions scrolls, so short screens keep them in reach. Where a screen is too short for both, such as at 400% zoom, the actions scroll too.

### Report View

From `lg` up it's a sortable table (Page, Status, Type, Response, Depth, Links found) with problems first by default, capped at 1600px and centred on ultrawide. Pages without a response time sort after the rest in either direction. Below `lg` it's a two-line list, with address and code on top, reason and time beneath. Rows open the page on the map.

Numbers in addresses sort by value, so `/page-2` comes before `/page-10`. `components/Report/reportRows.ts` pads them with zeros to compare them, because the browser's own numeric comparison puts `/page-100` before `/page-12` in Firefox 150, and reads the `20` in `%20` as a number.

A broken page's row is one line taller, naming the first page found that links to it and counting the rest ("Linked from /pricing and 2 more"). A long address there is cut short before the count is. In the table the line sits under the page's name, and the other columns stay level with the name.

A page that keeps its earlier result because Krawly couldn't check it again says so. In the table, "Couldn't check again" goes under its status. In the list it follows the reason, as in "Not Found, couldn't check again", and a long reason is cut short before it is. A page that turns out to be blocked has a new result, so it only says "Blocked".

The table's header stays pinned, and the rows' `scroll-mt-*` matches its height so a focused row scrolls clear of it. The browser scrolls to the row's button, so the button has to be as tall as its row (`ROW_SCROLL_BOX` in `components/Report/ReportTable.tsx`), or the row's top edge would stop under the header. Change the header's height and the margin together, including their `coarse:` sizes.

### Empty and Failed Screens

When the start page itself fails, the filters and view switch disappear, and an empty state offers Try again and Change address. If the address had a path and the site's home page could still load, it offers Crawl whole site too (`components/App/wholeSiteChance.ts`):

- After a 4xx, or a redirect that leads nowhere, it's the main action, since trying again would get the same answer.
- After a 429, a 5xx, a bot check, a timeout, or an error in Krawly's own code, the trouble may pass or cover the whole site, so Try again stays the main one, even if the address redirected first.
- When the site or Krawly's proxy can't be reached, or a redirect already led to the home page, it isn't offered.

On phones, three actions don't fit on one line, so the main one gets a row above the other two. Empty states centre with auto margins, so one taller than its space scrolls instead of being cut at both ends.

## Touch

On phones, icon buttons and primary actions are at least 44x44px (`size="touch"` on `Button`), labeled controls at least 30px tall, and dense list rows at least 32px.

Touch screens wider than a phone (tablets, and phones held sideways) keep the desktop chrome but size it for fingers with the `coarse:` variant (`pointer: coarse`, in `index.css`). It wins over the breakpoint variants, so where both set the same property, limit it to its widths, as in `sm:coarse:`.

- Zoom controls, menu items, and the buttons in empty states grow to 44px, as they do on phones.
- Labeled controls in the top bar and filter bar grow to 30 to 32px, and the home button to 36px.
- Text fields and selects grow to 16px text, since iOS zooms the page into anything smaller when it takes focus. The address field's "https://" grows with it.
- Where a control stays smaller than 44px but its bar has the room, `tap-area` (in `index.css`) stretches its touch area to 44px tall without changing how it looks. The view switch, the top bar's buttons, the notice's button, the report's column headers, and the landing page's Crawl site button and footer link use it.

## The Page

- **Height:** never use `h-screen` or `min-h-screen` (`100vh`). The app shell in `App.tsx` uses `min-h-svh`, so the canvas doesn't resize as mobile browser bars animate, and the landing page uses `min-h-dvh`.
- **Scroll:** the app usually fits the screen without scrolling, so the page returns to the top as it opens, or its header could be stuck above the screen. `overscroll-behavior: none` on `html` blocks pull-to-refresh and swipe-back.
- **Short screens:** at 400% zoom, the notes can fill the screen on their own. So `<main>` keeps at least 176px, enough for the details to show a page's status, and the page scrolls to reach it. From `sm` up, touch screens go without that minimum (`sm:coarse:min-h-0`), so the page doesn't scroll on most phones turned sideways. Opening the details scrolls the page down to them, but not once it's pinched, since the view would move between the two taps of a double tap and the second would count.
- **Keyboard:** the address field blurs on submit, so a phone's keyboard closes during the landing page's fade rather than as the app opens.
- **Zoom:** a pinch zooms the page anywhere but on the map, so `client/index.html` never limits it with `maximum-scale`.
- **Notches:** `client/index.html` declares `viewport-fit=cover`. The app shell and landing page pad by the left and right safe-area insets for landscape phones, and the headers, footer, details, zoom controls, and report by the top or bottom ones. On a header, the outer `<header>` carries the padding and its inner row the fixed height.
