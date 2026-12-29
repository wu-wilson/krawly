---
paths:
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/render/*.ts"
  - "client/src/graph/*.ts"
  - "client/src/hooks/useCrawlMap.ts"
  - "client/src/hooks/useFrameLoop.ts"
  - "client/src/hooks/useLandingHandoff.ts"
  - "client/src/hooks/useRecentMenu.ts"
  - "client/src/components/UI/styles.ts"
  - "client/src/components/Landing/demoCrawl.ts"
  - "client/src/components/Landing/layout.ts"
  - "client/src/components/Landing/silkPaths.ts"
  - "client/src/utils/doubleTap.ts"
---

# Styling

Reach for the primitives in `components/UI/` (`Button` and `ButtonLink`, `SegmentedControl`, `FilterTabs`, `SearchField`, `Select`, `Menu`, `Disclosure`, `CountedLine`, `Icon`) before writing new controls, so every screen and the landing demo stay consistent. One that shows only an icon needs an `aria-label` (`ariaLabel` on a `Menu`'s trigger).

## Theming

- Light theme only, with no theme toggle, `dark:` prefixes, or `data-theme` attributes.
- Colors use Tailwind's semantic tokens, never hex values in component files. The design-tokens skill lists them, along with the few colors that have no utility.
- One typeface (`font-sans`) and no monospace. Counts, codes, and times use `tabular-nums`.
- `index.css` undoes two parts of Tailwind's reset with `revert`: buttons leave it to the browser whether they inherit `tabular-nums`, and an open select's options keep the browser's padding.

## Visual Language

- The look is editorial and quiet. Hairline (1px) borders separate regions, and shadows are soft and rare.
- Each shadow has one job: `shadow-window` (the landing demo), `shadow-menu` (dropdowns and the failed copy note), `shadow-panel` and `shadow-sheet` (the details), `shadow-field` (the landing address field), `shadow-segment` (the chosen segment), and `shadow-focus` and `shadow-error` (the glow around a focused text field, red while it's invalid). All but those last two are tinted with ink.
- Corners stay small. Buttons and fields are 6px, smaller controls and the button inside the landing address field 5px, and the demo window, menus, and 44px touch buttons 8px, which is the most anything gets apart from the detail sheet's 12px top corners. The segmented track and boxed select sit between at 7px.
- No pills, `rounded-full` controls, heavily rounded floating cards, or glassmorphism.
- App text runs 12 to 15px, apart from the larger status codes in the details. Nothing primary goes below 12px, though a secondary hint such as a keyboard shortcut can.
- A ghost button is padded tighter than a filled one, and the details' close button reaches into the header's padding, so their label or icon lines up with nearby text.
- Selection is never an underline. Segmented controls lift the chosen segment onto white, filter tabs set the active tab in ink, and the selected report row takes the accent.

## Status

Status is a colored code followed by its reason in a neutral ink, as in "404 Not Found". Never use colored dots, badges, or pills for it, and never rely on color alone in text: always pair it with a code or a reason. On the map, where healthy and broken pages share a solid glyph, the details, the report, and the Broken filter carry the difference.

Codes are `text-broken` for broken pages, `text-redirect` for redirects, and ink for success, muted to `text-ink-3` in the details' link lists. Waiting, unchecked, and blocked pages are `text-ink-3`, and so is a bot check's code at the end of a redirect chain. The reason is `ink` in the details, `ink-2` in the report table, and `ink-3` on the report list's second line. With no code to color, the reason takes the color instead. "Couldn't check again" is always `ink-3`.

Use `describeStatus` from `engine/statusText.ts` and `TONE_CLASS` from `components/Detail/StatusCode.tsx` rather than mapping statuses yourself.

## Interactive States

Every clickable element has a hover state, a keyboard focus outline, and a color transition. `components/UI/styles.ts` holds the classes for these, along with the other shared class strings.

- **Transition:** `HOVER_TRANSITION` leaves the outline out, so focus shows at once.
- **Hover:** `hover:` applies only where a fine pointer can hover (redefined in `index.css`), so a tap doesn't leave a control looking hovered. Text fields show it only while unfocused (`hover:not-focus-within:`).
- **Contrast:** `ink-3` text is just short of 4.5:1 on `wash-hover`, so it darkens where that wash appears, as the time on a highlighted recent crawl does. An icon needs only 3:1 and can stay `ink-3`.
- **Focus ring:** `FOCUS_RING` is a 2px accent outline outside the element. Use `FOCUS_RING_INSET` for controls that fill their container edge to edge (report list rows, menu items, segments, zoom buttons), where an outside ring would be clipped or covered by a neighbor. A report table row draws the same ring on itself through `has-focus-visible:`, since its button stretches over the whole row. The arrow keys in the recent crawls menu leave focus in the address field, so the menu draws the ring on its active row or button itself.
- **Scrolling areas:** Firefox makes anything that scrolls a Tab stop, so the arrow keys can scroll it. One that fills its container needs `FOCUS_RING_INSET`, or its ring is clipped. The report's sticky header and rows would cover that ring, so an element beside the report draws it instead, hidden until `peer-focus-visible:` shows it. Leave the stop in place, since `tabIndex={-1}` would let a click focus the area in every browser.
- **Room for the ring:** an outside ring needs 4px inside a scroll container. The filter bar's tab group pads itself, and the details and report have it in their content padding. The details and the page also keep 4px of scroll padding, so Tab never scrolls a ring past the edge.
- **Text fields:** focus is an ink border and `shadow-focus`. Neither shows in forced colors, so use `focus:outline-hidden`, which still outlines the field there.
- **Forced colors:** a pressed control is underlined (`index.css`) and a primary button outlined, since the fills that set them apart are gone.

Don't stack offset utilities to override one, since Tailwind resolves conflicts by stylesheet order, not class order.

## Moving Focus

Keyboard focus never drops to the page when the control holding it goes away. `<main>` has `tabIndex={-1}` to catch it.

- `EmptyState` sends focus to `<main>` when it replaces the focused control, or when its own action removes it. It does this from a layout effect, whose cleanup runs before the element is gone. The phone filters' Clear button does the same as it's pressed.
- Pause and Resume share one button to keep focus. When a crawl ends, focus on its controls moves to Share. Check broken again hands focus to Pause, then gets it back when the recheck ends, or Share does if nothing is broken any more. Each move has to be decided as the status changes, before the controls unmount.
- A recheck can take a focused row out of a filtered report, so `useFocusFallback` sends focus to `<main>` when the control holding it leaves with an answer. That also catches Crawl whole site, which leaves as its crawl starts. It holds back if something else already took the focus, as Check broken again does when Pause leaves with the last answer.
- The details take focus when a page opens, even one they already show, and give it back on closing, or to `<main>` when it can't go back. Their container takes it rather than a button, so a click on the map shows no ring.
- Check again leaves while its page is checked, so it hands focus to the details. It gets focus back if the page is still broken and focus hasn't moved on by then.
- A menu closes when focus leaves it by any route, and when its items change while it's open, so a tap meant for one can't land on another. The recent crawls menu stays open as its rows are removed, so it ignores a double tap's second tap when that lands on something new (`utils/doubleTap.ts`). That relies on keying the rows by address, or the next row would reuse the button just pressed and lose its site too. Opening the menu has the same guard, since a phone's keyboard can move the page between the two taps, and so do Check broken again, Check again, Crawl whole site, an empty state's buttons, a report row, and a tap on the map, since something else ends up under the pointer. A report row uses the map's limit for a finger even with a mouse, since a click's `pointerType` can say mouse for a finger in WebKit.
- A menu calls `preventDefault()` on the Escape it handles, and the details ignore an Escape marked that way, so one press doesn't close both.
- Focus can move while a key is still held, and the held key never presses the control it lands on ("Held Keys" in `component-patterns.md`).

## Animation

Animation is a first-class concern. Hover, a text field's focus, selection, panels, and the map ease, while content that appears or disappears (disclosures, closing menus) switches instantly. Motion stays inside the product, with no page-load entrance animations. The design-tokens skill lists the easing and timings.

- Prefer `transform` and `opacity`, which don't trigger layout.
- Use CSS `transition` for state changes and `@keyframes` for continuous loops. Only Canvas and values CSS can't animate, such as the landing silk's sway, are animated in script.
- Pause a loop while it's hidden, so it stops repainting. `.loader-sweep` is in the `components` layer so that utilities, such as the one that pauses it, can override it.
- Name timings used in script as constants next to the code that uses them. A timer that matches a CSS transition has to change with it: `SLIDE_MS` and the slide's `duration-*` class in `components/Detail/DetailPanel.tsx`, and `LANDING_FADE_MS` in `hooks/useLandingHandoff.ts` and the fade in `components/Landing/LandingPage.tsx`.
- The details are laid out off screen before they open, or the first slide would have nowhere to start.

Respect `prefers-reduced-motion`, with `useMediaQuery(REDUCED_MOTION_QUERY)` while rendering and `prefersReducedMotion()` elsewhere. The landing demo shows its finished map, the silk holds still, and the loading line stops sweeping. On the map, the view, pages, and links reach their spots at once, with no momentum, pulses, or ripples, while labels, filters, and the selection still fade. Pages and links get their progress from `moveProgress`, which is already done with the setting on. The landing page stays until the app takes over, since its fade would be instant and leave a blank screen. CSS transitions and smooth scrolling are off.
