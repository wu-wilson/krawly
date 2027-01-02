---
paths:
  - "client/index.html"
  - "client/public/og.png"
  - "client/src/components/Landing/*"
  - "client/src/hooks/useCrawl.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useRecentMenu.ts"
  - "client/src/utils/recentCrawls.ts"
---

# The Landing Page

Content sits in a 1200px column (`COLUMN` in `layout.ts`). From `sm` up, text is inset (`INSET`) to line up with the demo window's edges, and the header logo is nudged left so its ink, not its viewBox, aligns.

The header holds only the logo, since the hero carries the call to action. The footer is a bar the same height as the header. Where its sentence and link don't fit on one line, they stack and the bar grows.

The meta description, `og:description`, and `public/og.png` (1200×630, described by `og:image:alt`) repeat the hero's copy, so change them together. `index.html` also preloads the Latin font file, so the page doesn't flash the fallback first.

## Address Field

- On phones it drops its "https://" prefix, keeps the button inside, and grows so the button is a 44px target. Below `xs` the button shows only its arrow. On wider touch screens, the prefix grows to 16px along with the text.
- The input and its label fill the field's height, so a press anywhere beside the button starts typing.
- The field blurs on submit, so a phone's keyboard closes during the landing page's fade rather than as the app opens.
- The error remounts on each failed submit, so screen readers announce the same message again.
- An address in a shared link that `toCrawlUrl` rejects goes in the field, with the error already showing. Unlike Change address, it doesn't move focus there, since the page is still loading and a phone could open its keyboard.

## Recent Crawls

The last five sites crawled are kept in `localStorage` (`utils/recentCrawls.ts`), one entry per host, each with the address as it was crawled and when that crawl started. They never leave the browser, so keep them out of the URL, exports, requests, and logs.

- A crawl is saved once its start page answers, even with an error like a 404. An address that never answers isn't saved.
- Saved entries that aren't valid are dropped as they're read. Storage can also be blocked or full, which must never break a crawl or the page.
- The list is read again each time the menu opens and just before each write, so tabs keep each other's crawls unless two save at almost the same moment. Removing a row drops whatever is saved for its host, even a newer crawl from another tab.

The address field shows them in a menu (`RecentCrawls.tsx`, with its state and keys in `hooks/useRecentMenu.ts`). With nothing saved, it's a plain text field.

- The menu opens when someone clicks, taps, or tabs into the empty field or presses Arrow Down there, never because code moved focus.
- A tap outside closes it, but a scroll doesn't, so every row can be reached on a short screen.
- It's as wide as the field, and covers what's below without moving the page. A long address is cut short before the time or the x is. On phones and touch screens, Clear all is 44px tall like the rows, since the first row sits right under it and would cover part of a `tap-area`.
- To screen readers it's a combobox with a grid, since a menu item or a listbox option can't hold a second button. The arrow keys move by row and column, which puts Clear all above the first row's x.
- The arrow keys leave focus in the field and point `aria-activedescendant` at the active button, so typing still lands in the field and the menu draws the focus ring on its active row or button itself. Pressing something in the menu keeps focus in the field too, because the menu closes when focus is lost.
- A screen reader can put focus on a button directly, and the next arrow key, Escape, or removal returns it.

## Demo Window

The window is decoration, so it's `inert`, and a hidden sentence describes it to screen readers. In forced colors its map keeps the light background its colors are drawn for (`forced-color-adjust-none`).

Phones play a compact crawl, round and two rings deep, so the square window shows the whole map. Their top bar keeps only Share, and the filter row All, Broken, and Redirects.

The sample crawl's few problems are placed by hand (`HUBS` in `demoCrawl.ts`). All but one are within two rings so the compact crawl keeps them, and broken pages have no children, since Krawly doesn't read their links. Its response times are set so that about one page in seven is slow.

## Silk

The silk is pinned to the demo window's top-right and bottom-left corners at a fixed size, and fades out about 240px past the window, so ultrawide screens see it dissolve rather than stretch. The lower half is the upper one turned around and slid left, so its deep curve sits beside the spec list. Its wrapper has no z-index, since one would lift the silk above the window and the hero's text.

Narrower screens adjust it in `index.css` (`.silk-upper` and `.silk-lower`):

- Below 1132px, each half fades out as it nears the window.
- Below `md` inside the safe-area insets, it's drawn at 60% scale to stay clear of the hero's text. The upper half also sits 28px lower, clear of the hero's sample links where they wrap, and its fade moves up by as much so it still ends at the window's top edge.

## Fade to the App

`LANDING_FADE_MS` in `useLandingHandoff.ts` has to match the fade's `duration-*` class in `LandingPage.tsx`. With reduced motion on, the page stays until the app takes over, since its fade would be instant and leave a blank screen.
