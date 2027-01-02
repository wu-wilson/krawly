---
paths:
  - "client/src/**/*.tsx"
  - "client/src/hooks/useCopy.ts"
  - "client/src/hooks/useFocusFallback.ts"
  - "client/src/hooks/useMapGestures.ts"
  - "client/src/hooks/useRecentMenu.ts"
  - "client/src/utils/doubleTap.ts"
  - "client/src/utils/heldKey.ts"
---

# Interaction

## Moving Focus

Inside the app, keyboard focus is never left on the page when the control holding it goes away. `<main>` has `tabIndex={-1}` to catch it.

- A recheck can take a focused row out of a filtered report, so `useFocusFallback` sends focus to `<main>` when the control holding it leaves with an answer. That also catches Crawl whole site, which leaves as its crawl starts. It holds back if something else already took the focus, as Retry broken links does when Pause leaves with the last answer.
- A menu closes when focus leaves it by any route, and when its items change while it's open, so a tap meant for one can't land on another.
- A menu calls `preventDefault()` on the Escape it handles, and the details ignore an Escape marked that way, so one press doesn't close both.

## Held Keys

Holding a key sends its press again and again, and focus or a button's label can change between one press and the next. So `utils/heldKey.ts` drops any repeat that would act a second time, before a handler or the browser sees it. That covers every control, so don't check `e.repeat` in a component.

- Enter and Escape act once per press. The zoom buttons are the exception, since `data-repeats-while-held` lets a held Enter keep zooming.
- Space and the other keys that type repeat only while focus stays where they were pressed, and only if no handler called `preventDefault()` on that first press. The recent crawls menu relies on that call, since its focus stays in the address field and a held Space would type there once the menu closes.
- Everything else, like the arrow keys, Tab, and Backspace, always repeats.

## Double Taps

Pressing a control can take it away, move it, or cover it, and a double tap's second tap would then press whatever is there instead. So `utils/doubleTap.ts` drops a tap within 350ms and 24px of the last one if it lands on something new and the first control is no longer under the first tap. That covers every link, button, field, and canvas, so don't check for a second tap in a component. Only the map does, since a second tap on its canvas lands on the same control (see `map.md`).

- A press counts or is dropped as a whole. If only its release were dropped, the finger would stay stuck to the map.
- Key presses count, and so do presses from assistive tech. Firefox sends those as a click with a `detail` of 1 and no pointer events, so they look like the end of a dropped press. The guard forgets a dropped press after the same 350ms and 24px, or it would drop them too.
- The map and the report's rows wait 500ms, since what comes next is the map (`data-slow-double-tap`). Keep the rest at 350ms, or Try again pressed again after a quick failure would be dropped.
- Key a list's rows by what they show, not their position. Otherwise the next row reuses the button that was just pressed, and the second tap acts on it too.

## Dragging

Anything a finger drags, like the map or the details' handle, needs both of these:

- `touch-none`, or the browser scrolls or zooms the page at the same time.
- `setPointerCapture`, with `onPointerCancel` ending the drag, since iOS Safari takes touches over for system gestures.

Neither `pointerup` nor `pointercancel` reaches an element that's removed mid-drag. So the details' drag ends as soon as the sheet closes or becomes a side panel, or it would carry on the next time the sheet opens.

## Copying

Copy text with `useCopy`. It falls back to `execCommand`, because `navigator.clipboard` is missing in older browsers and on insecure origins. When a copy button has only an icon, a check says it worked, and a note above the button says it didn't.

## Announcements

Screen readers announce changes to a `role="status"` region but not the text it mounts with, so the top bar's crawl region starts empty and fills after `ANNOUNCE_DELAY_MS`. It speaks once per change of state, for a recheck as well as a crawl, rather than on every page count.
