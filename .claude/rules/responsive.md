---
paths:
  - "client/index.html"
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/components/App/wholeSiteChance.ts"
  - "client/src/components/Landing/layout.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useMediaQuery.ts"
---

# Responsive Design

How each screen adapts, from phones to ultrawide. How the map fits its view is in `map.md`.

## Breakpoints

Base styles target the smallest screen, and responsive overrides layer on top. The breakpoints are declared in rem in `index.css`: `xs` (288px), `sm` (640px), `md` (768px), `lg` (1024px). A larger default font size moves them along with everything else, so 1440px at 24px text gets the layout of a 960px screen.

- Layout that switches in script uses the queries in `hooks/useMediaQuery.ts`, which have to stay in step with the CSS.
- Chrome that has to fit the width inside the safe-area insets uses the `@safe-xl:` and `@max-safe-xl:` container variants (`--container-safe-xl` in `index.css`), as the top bar does. They measure the nearest `@container` ancestor, which is the app shell or the landing `<main>`.
- Hardly any phone is narrower than `xs` at the normal font size, so `max-xs:` is there to keep larger text and heavy zoom usable.

## App Chrome

- **Top bar:** below 1280px inside the safe-area insets, the mark stands in for the logo and the host sits over the status sentence, since tablets would cut a long host short if the two shared a line. Below `lg`, Retry broken links shows only its icon, and so does Export beside it, so the status sentence keeps its room (`iconOnlyBelowLg` on `Button`). Below `sm` the actions move into a "more" menu, the Graph/Report switch moves to the row below, and a copied share link is confirmed in place of the status sentence. The host is cut short before the status sentence is.
- **Filters:** from `sm` up, the tabs and the type select scroll sideways if space runs out. Below `sm`, one native select replaces the tabs, and there are no type or search controls. So when a shared link brings those filters, a row names them with a Clear button.
- **Notice:** the bar under the filters holds the notes on what the crawl covers. The page limit's note shares a line with the other one where they fit, and a long path is shortened the way the map's labels are, so the bar stays short on phones.

## Views

Switching between the graph and the report is instant, with no cross-fade. The inactive one is `invisible`, which also takes it out of the tab order and the accessibility tree. The details are hidden with the map rather than unmounted, so they come back as they were.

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
- Text fields grow to 16px text, since iOS zooms the page into any smaller one that takes focus. Selects don't need to, since tapping one on screen doesn't zoom.
- Where a control stays smaller than 44px but its bar has the room, `tap-area` (in `index.css`) stretches its touch area to 44px tall without changing how it looks.

## The Page

- **Height:** never use `h-screen` or `min-h-screen` (`100vh`). The app shell in `App.tsx` uses `min-h-svh`, so the canvas doesn't resize as mobile browser bars animate, and the landing page uses `min-h-dvh`.
- **Scroll:** the app usually fits the screen without scrolling, so the page returns to the top as it opens, or its header could be stuck above the screen. `overscroll-behavior: none` on `html` blocks pull-to-refresh and swipe-back.
- **Short screens:** at 400% zoom, the notes can fill the screen on their own. So `<main>` keeps at least 176px, enough for the details to show a page's status, and the page scrolls to reach it. From `sm` up, touch screens go without that minimum (`sm:coarse:min-h-0`), so the page doesn't scroll on most phones turned sideways.
- **Zoom:** a pinch zooms the page anywhere but on the map, and there too once the page is zoomed in, so `client/index.html` never limits it with `maximum-scale`.
- **Notches:** `client/index.html` declares `viewport-fit=cover`. The app shell and landing page pad by the left and right safe-area insets for landscape phones, and the headers, footer, details, zoom controls, and report by the top or bottom ones. On a header, the outer `<header>` carries the padding and its inner row the height, which is fixed on the landing page and a minimum in the app, where the top bar wraps if it runs out of room.
