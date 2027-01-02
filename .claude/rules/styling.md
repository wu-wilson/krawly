---
paths:
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/components/Landing/layout.ts"
  - "client/src/components/UI/styles.ts"
  - "client/src/hooks/useFocusFallback.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useRecentMenu.ts"
  - "client/src/render/colors.ts"
  - "client/public/*.png"
  - "client/public/*.svg"
---

# Styling

Reach for the primitives in `components/UI/` before writing new controls, so every screen and the landing demo stay consistent. One that shows only an icon needs an `aria-label` (`ariaLabel` on a `Menu`'s trigger).

Compose conditional styles with template literals, and extract repeated ones into variables at the top of the file. Don't stack offset utilities to override one, since Tailwind resolves conflicts by stylesheet order, not class order.

## Sizes

Everything is sized in rem, so a visitor's larger default font size grows the whole interface the way page zoom does. The docs give sizes in px at the normal 16px.

- Text uses the `text-*` steps in `index.css`, each named for its px size (`text-12.5` is 0.78125rem). They replace Tailwind's own, so `text-sm` does nothing. Only `text-12` and `text-14` set a line height, and text keeps it when another step overrides the size, as in `text-14 sm:text-13`.
- Heights, widths, padding, and gaps use Tailwind's spacing scale, where 34px is `8.5`. An arbitrary value is in rem too.
- `Icon` and `KrawlyMark` take a px size and draw it in rem.
- What doesn't hold text can stay in px, like hairlines, corners, shadows, the map, and the landing page's silk and side margins.

## Colors

- Light theme only, with no theme toggle, `dark:` prefixes, or `data-theme` attributes.
- Colors use the semantic tokens in `index.css`, never hex values in component files.
- **Backgrounds:** `ground` is the landing page, `surface` the app, windows, panels, and fields, and `canvas` the map's backdrop.
- **Ink:** `ink` is main text and primary buttons, `ink-2` secondary text, `ink-3` labels, muted text, and placeholders, and `ink-4` the second line of two-tone headings.
- **Lines:** `line` is hairline borders, `line-soft` row dividers, and `line-strong` fields and outlined buttons.
- **Washes:** `wash-row` is a hovered row and the notice bars, `wash-well` the search field and segmented track, and `wash-hover` a hovered ghost button or menu item.
- **No utility:** the dot grid's `--graph-grid` and the silk's `--silk-*` are read with `var()`. The silk's colors run from silver to ink, and are only for the landing silk, the share image (`og.png`), and the loading line.

Canvas can't read CSS variables, so the map's colors are hex in `render/colors.ts`. The ones it shares with `index.css` have to change with it.

## Type

- One typeface (`font-sans`, Instrument Sans at 400, 500, or 600) and no monospace. Counts, codes, and times use `tabular-nums`.
- Its two files in `client/src/fonts/`, Latin and Latin Extended, are copies of the ones Google Fonts serves. `index.html` preloads the Latin one, so the page doesn't flash the fallback first.
- `index.css` undoes two parts of Tailwind's reset with `revert`: buttons leave it to the browser whether they inherit `tabular-nums`, and an open select's options keep the browser's padding.

## Visual Language

- The look is editorial and quiet. Hairline (1px) borders separate regions, and shadows are soft and rare.
- Each shadow token in `index.css` has one job, which its name says. `shadow-menu` also sits under the failed copy note, and `shadow-focus` and `shadow-error`, the glow around a focused text field, are the only two not tinted with ink.
- Corners stay small. Buttons and fields are 6px, smaller controls and the button inside the landing address field 5px, and the demo window, menus, and 44px touch buttons 8px, which is the most anything gets apart from the detail sheet's 12px top corners. The segmented track and boxed select sit between at 7px.
- No pills, `rounded-full` controls, heavily rounded floating cards, or glassmorphism.
- App text runs 12 to 15px, apart from the larger status codes in the details and the fields on touch screens. Nothing primary goes below 12px, though a secondary hint such as a keyboard shortcut can.
- A ghost button is padded tighter than a filled one (except at 44px), and the details' close button reaches into the header's padding, so their label or icon lines up with nearby text.
- Selection is never an underline, except in forced colors. Segmented controls lift the chosen segment onto white, filter tabs set the active tab in ink, and the selected report row takes the accent.
- Icons are drawn at stroke 1.5, except share, external, and more, whose small shapes read better heavier.
- The mark keeps its inner ring at every size, so it never reads as a cube. The favicon is its own cut of the mark, heavier and with threads that sag more, and `apple-touch-icon.png` puts that cut on a square tile, since iOS rounds the corners itself. Redraw both by hand when the mark changes.

## Status

Status is a colored code followed by its reason in a neutral ink, as in "404 Not Found". With no code, the reason takes the color. Use `describeStatus` from `engine/statusText.ts` and `TONE_CLASS` from `components/Detail/StatusCode.tsx` rather than mapping statuses yourself.

Never use colored dots, badges, or pills for it, and never rely on color alone in text: always pair it with a code or a reason.

Waiting, unchecked, and blocked pages are `text-ink-3`. So are a bot check's code at the end of a redirect chain, a success in the details' link lists, and "Couldn't check again".

## Interactive States

Every clickable element has a hover state, a keyboard focus outline, and a color transition. `components/UI/styles.ts` holds the classes for these, along with the other shared class strings.

- **Transition:** `HOVER_TRANSITION` leaves the outline out, so focus shows at once.
- **Hover:** `hover:` applies only where a fine pointer can hover (redefined in `index.css`), so a tap doesn't leave a control looking hovered. Text fields show it only while unfocused (`hover:not-focus-within:`).
- **Contrast:** `ink-3` text is just short of 4.5:1 on `wash-hover`, so it darkens where that wash appears, as the time on a highlighted recent crawl does. An icon needs only 3:1 and can stay `ink-3`.
- **Focus ring:** `FOCUS_RING` is a 2px accent outline outside the element. Use `FOCUS_RING_INSET` for controls that fill their container edge to edge, like menu items and segments, where an outside ring would be clipped or covered by a neighbor. A report table row draws the same ring on itself through `has-focus-visible:`, since its button stretches over the whole row. The arrow keys in the recent crawls menu leave focus in the address field, so the menu draws the ring on its active row or button itself.
- **Scrolling areas:** Firefox makes anything that scrolls a Tab stop, so the arrow keys can scroll it. One that fills its container needs `FOCUS_RING_INSET`, or its ring is clipped. The report's sticky header and rows would cover that ring, so an element beside the report draws it instead, hidden until `peer-focus-visible:` shows it. Leave the stop in place, since `tabIndex={-1}` would let a click focus the area in every browser.
- **Room for the ring:** an outside ring needs 4px inside a scroll container. The filter bar's tab group pads itself, and the details and report have it in their content padding. The details and the page also keep 4px of scroll padding, so Tab never scrolls a ring past the edge.
- **Text fields:** focus is an ink border and `shadow-focus`. Neither shows in forced colors, so use `focus:outline-hidden`, which still outlines the field there.
- **Forced colors:** a pressed control is underlined (`index.css`) and a primary button outlined, since the fills that set them apart are gone. The map in the landing demo keeps its light background, which its colors are drawn for (`forced-color-adjust-none`).

## Moving Focus

Inside the app, keyboard focus is never left on the page when the control holding it goes away. `<main>` has `tabIndex={-1}` to catch it. Starting a crawl from the landing page and going back with the home button do leave it there, since each swaps the whole screen and Tab should start again from the top.

- `EmptyState` sends focus to `<main>` when it replaces the focused control, or when its own action removes it. It does this from a layout effect, whose cleanup runs before the element is gone. The phone filters' Clear button does the same as it's pressed.
- Pause and Resume share one button to keep focus. When a crawl ends, focus on its controls moves to Share. Retry broken links hands focus to Pause, then gets it back when the recheck ends, or Share does if nothing is broken any more. Each move has to be decided as the status changes, before the controls unmount.
- A recheck can take a focused row out of a filtered report, so `useFocusFallback` sends focus to `<main>` when the control holding it leaves with an answer. That also catches Crawl whole site, which leaves as its crawl starts. It holds back if something else already took the focus, as Retry broken links does when Pause leaves with the last answer.
- The details take focus when a page opens, even one they already show, and give it back on closing, or to `<main>` when it can't go back. `<body>` never counts as the place focus was, since following a link inside the details leaves focus there until they take it back. Their container takes it rather than a button, so a click on the map shows no ring.
- Check again leaves while its page is checked, so it hands focus to the details. It gets focus back if the page is still broken and focus hasn't moved on by then.
- A menu closes when focus leaves it by any route, and when its items change while it's open, so a tap meant for one can't land on another.
- A menu calls `preventDefault()` on the Escape it handles, and the details ignore an Escape marked that way, so one press doesn't close both.

## Animation

Animation is a first-class concern. Hover, a text field's focus, selection, and panels ease, while content that appears or disappears (disclosures, closing menus) switches instantly. Motion stays inside the product, with no page-load entrance animations.

- The easing is `ease-quart`. Hover and color changes run 200ms, panels slide over 300ms, and menus open in 150ms.
- Prefer `transform` and `opacity`, which don't trigger layout.
- Use CSS `transition` for state changes, and `@keyframes` for continuous loops and for a menu as it opens.
- Pause a loop while it's hidden, so it stops repainting. `.loader-sweep` is in the `components` layer so that utilities, such as the one that pauses it, can override it.
- A timer that matches a CSS transition has to change with it: `SLIDE_MS` and the slide's `duration-*` class in `components/Detail/DetailPanel.tsx`, and `LANDING_FADE_MS` in `hooks/useLandingHandoff.ts` and the fade in `components/Landing/LandingPage.tsx`.
- The details are laid out off screen before they open, or the first slide would have nowhere to start.

With reduced motion on, `index.css` turns off CSS transitions, smooth scrolling, the loading line's sweep, and a menu's opening. The landing page stays until the app takes over, since its fade would be instant and leave a blank screen.
