---
paths:
  - "client/src/components/Report/*"
---

# The Report

From `lg` up it's a sortable table with problems first by default, capped at 1600px and centred on ultrawide. Pages without a response time sort after the rest in either direction. Below `lg` it's a two-line list, with address and code on top, reason and time beneath. Rows open the page on the map. While it's hidden, the report stops following the crawl.

- **Numbers in addresses** sort by value, so `/page-2` comes before `/page-10`. `reportRows.ts` pads them with zeros to compare them, because the browser's own numeric comparison reads the `20` in `%20` as a number, and in Firefox it puts `/page-100` before `/page-12`.
- **A broken page's row** is one line taller, naming the first page found that links to it and counting the rest ("Linked from /pricing and 2 more"). In the table the line sits under the page's name, and the other columns stay level with the name.
- **A page that keeps its earlier result** because Krawly couldn't check it again says so. In the table, "Couldn't check again" goes under its status. In the list it follows the reason, as in "Not Found, couldn't check again", and a long reason is cut short before it is. A page that turns out to be blocked has a new result, so it only says "Blocked".
- **The table's header** stays pinned, and the rows' `scroll-mt-*` matches its height so a focused row scrolls clear of it. The browser scrolls to the row's button, so the button has to be as tall as its row (`ROW_SCROLL_BOX` in `ReportTable.tsx`), or the row's top edge would stop under the header. Change the header's height and the margin together, including their `coarse:` sizes.
- **A table row's focus ring** is drawn on the row through `has-focus-visible:`, since its button stretches over the whole row.
