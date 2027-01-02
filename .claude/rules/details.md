---
paths:
  - "client/src/App.tsx"
  - "client/src/components/Detail/*"
  - "client/src/components/UI/CountedLine.tsx"
  - "client/src/graph/viewMath.ts"
---

# The Details

The details are a side panel from `lg` up, and on short landscape screens where a sheet would cover the map. Otherwise they're a bottom sheet with a drag handle (`PANEL_QUERY` in `DetailPanel.tsx`).

## The Panel and the Sheet

- Both are one container, so crossing the breakpoint keeps focus, scroll, and open disclosures.
- They're laid out off screen before they open, or the first slide would have nowhere to start. `SLIDE_MS` has to match the slide's `duration-*` class.
- On short screens the sheet stops at 60% of the map's height (`MAX_SHEET_SHARE` in `graph/viewMath.ts`), so a strip of map always shows.
- Dragging the handle down closes the sheet, judged by where the pointer lifts, since a quick flick can end before its last move renders.
- Opening the details scrolls the page down to them, but not once it's pinched, since the view would move between the two taps of a double tap and the second would count.
- Everything but the actions scrolls, so short screens keep them in reach. Where a screen is too short for both, such as at 400% zoom, the actions scroll too.

## Focus

- The details take focus when a page opens, even one they already show, and give it back on closing, or to `<main>` when it can't go back. `<body>` never counts as the place focus was, since following a link inside the details leaves focus there until they take it back.
- Their container takes it rather than a button, so a click on the map shows no ring.
- Check again leaves while its page is checked, so it hands focus to the details. It gets focus back if the page is still broken and focus hasn't moved on by then.

## Contents

- A page's own address stops at six lines, which keeps the status on screen. The ones it redirects to wrap in full, and so do links to pages the crawl didn't include, since they may appear nowhere else and a touch screen can't hover to read the rest.
- In a broken page's details, a page under "Linked from" has a second line quoting its link and counting any others to the same place (“Webhooks” and 2 more). Long words are cut short before the count is, as in the report. Both use `CountedLine`, whose `dir="auto"` makes Arabic or Hebrew lose its end rather than its start.
- In the sheet and on touch screens, buttons are 44px and path-trail rows 32px.

## Actions

Once a crawl or a recheck is over, a broken page's actions start with Check again, and Copy URL shrinks to its icon.

- At 44px, the three tighten up where they have less than 320px, so they stay on one line. Less padding is enough for the side panel, but 320px phones need smaller gaps between them too (`TIGHT_THREE` in `DetailActions.tsx`).
- With less than 288px, Open page shrinks to its icon as well, and the pair on other pages tightens up the same way (`TIGHT_TWO`).
