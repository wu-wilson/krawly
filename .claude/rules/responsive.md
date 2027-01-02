---
paths:
  - "client/index.html"
  - "client/src/**/*.tsx"
  - "client/src/**/*.css"
  - "client/src/components/Landing/layout.ts"
  - "client/src/hooks/useMediaQuery.ts"
---

# Responsive Design

What every screen shares, from phones to ultrawide. How each part of Krawly adapts is in its own rule, like `details.md`. The silk's breakpoints in `index.css` are in `landing.md`.

## Breakpoints

Base styles target the smallest screen, and responsive overrides layer on top. The breakpoints are declared in rem in `index.css`: `xs` (288px), `sm` (640px), `md` (768px), `lg` (1024px). A larger default font size moves them along with everything else, so 1440px at 24px text gets the layout of a 960px screen.

- Layout that switches in script uses the queries in `hooks/useMediaQuery.ts`, which have to stay in step with the CSS.
- Chrome that has to fit the width inside the safe-area insets uses the `@safe-xl:` and `@max-safe-xl:` container variants (`--container-safe-xl` in `index.css`), as the top bar does. They measure the nearest `@container` ancestor, which is the app shell or the landing `<main>`.
- Hardly any phone is narrower than `xs` at the normal font size, so `max-xs:` is there to keep larger text and heavy zoom usable.

## Touch

On phones, icon buttons and primary actions are at least 44x44px (`size="touch"` on `Button`), labeled controls at least 30px tall, and dense list rows at least 32px.

Touch screens wider than a phone (tablets, and phones held sideways) keep the desktop chrome but size it for fingers with the `coarse:` variant (`pointer: coarse`, in `index.css`). It wins over the breakpoint variants, so where both set the same property, limit it to its widths, as in `sm:coarse:`.

- Zoom controls, menu items, and the buttons in empty states grow to 44px, as they do on phones.
- Labeled controls in the top bar and filter bar grow to 30 to 32px, and the home button to 36px.
- Text fields grow to 16px text, since iOS zooms the page into any smaller one that takes focus. Selects don't need to, since tapping one on screen doesn't zoom.
- Where a control stays smaller than 44px but its bar has the room, `tap-area` (in `index.css`) stretches its touch area to 44px tall without changing how it looks.

## The Page

- **Height:** never use `h-screen` or `min-h-screen` (`100vh`). The app shell in `App.tsx` uses `min-h-svh`, so the canvas doesn't resize as mobile browser bars animate, and the landing page uses `min-h-dvh`.
- **Scroll:** `overscroll-behavior: none` on `html` blocks pull-to-refresh and swipe-back.
- **Zoom:** a pinch zooms the page anywhere but on the map, and there too once the page is zoomed in, so `client/index.html` never limits it with `maximum-scale`.
- **Notches:** `client/index.html` declares `viewport-fit=cover`. The app shell and landing page pad by the left and right safe-area insets for landscape phones, and the headers, footer, details, zoom controls, and report by the top or bottom ones. On a header, the outer `<header>` carries the padding and its inner row the height, which is fixed on the landing page and a minimum in the app, where the top bar wraps if it runs out of room.
