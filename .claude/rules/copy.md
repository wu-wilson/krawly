---
paths:
  - "client/index.html"
  - "client/src/**/*.tsx"
  - "client/src/components/App/emptyCopy.ts"
  - "client/src/components/App/options.ts"
  - "client/src/engine/statusText.ts"
  - "client/src/hooks/useCrawlNotes.ts"
  - "client/src/hooks/useStatusLine.ts"
  - "client/src/utils/crawlAge.ts"
  - "client/src/utils/export.ts"
---

# Copy

Wording that describes pages lives in `engine/statusText.ts`, or in `components/App/emptyCopy.ts` for the screens shown when no page passes the filters or the start page fails. Add to those rather than writing it inline, so the map, details, report, and exports all say the same thing. `ErrorBoundary` has its own words, since its screen doesn't describe a page.

- Copy is plain sentences with no em dashes or colons. Krawly is spelled with a K only as the product name, so "crawl" stays "crawl".
- "Couldn't check again" isn't part of the reason from `describeStatus`, because the CSV has a column for that reason.
- After rechecking a single page, the status sentence says "The page is still broken" or "The page couldn't be checked", because "1 page" would read as the site's total. When only some of the pages could be checked, it's kept short enough for both counts to fit on a 320px screen.
