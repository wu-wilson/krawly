---
paths:
  - "client/src/**/*.tsx"
  - "client/src/hooks/*.ts"
  - "client/src/react-types.ts"
  - "client/src/store/*.ts"
---

# React

## Components

- Write components as `const` arrow functions typed `React.FC<Props>`. `React.FC` can't type a generic one, so write those as `const X = <T extends string>(props: XProps<T>): React.ReactElement`.
- TypeScript accepts a `React.FC` with a forgotten `return`, so `react-types.ts` bans `undefined` as a return value and `noImplicitReturns` covers class `render` methods. Keep the file `.ts`, since `skipLibCheck` would hide errors in a `.d.ts`. To return only `children`, write `children ?? null`.
- `ErrorBoundary` is the one class, since React has no hook for it. It also stops the crawl, which runs outside React and would carry on behind the error page.
- Name the props interface `{ComponentName}Props` and put it above the component. File-level constants go between the two, and private sub-components and helpers go after the component.
- When a parent needs a DOM ref, take `ref` as a prop.
- Wrap a component in `React.memo<Props>` (with a `displayName`) only when a parent re-renders it often with unchanged props.
- Extract sub-components or custom hooks when a component exceeds ~150 lines, and a hook when its logic exceeds ~20 lines or is reused.

## State

Local UI state goes in `useState`, and state that components share goes in the Zustand store.

The store changes its Maps in place, then one microtask copies `nodes` for the whole batch. `edges` is never copied, so a component that selects the whole Map won't see new ones. Selecting single edges works, since a new edge always updates a node too.

`nodes` changes on every flush during a crawl, so select narrowly:

- Prefer a primitive or a stable object (`s.stats`, `selectRoot`, `s.nodes.get(id)`) over the whole Map.
- For a handful of nodes or edges, select just those with `useShallow`, as `LinkRows` does. `edgeKey` finds an edge by the two pages it joins, instead of searching tens of thousands.
- `useCrawlHosts`, `useStatusLine`, and `useCrawlNotes` already select the hosts, the status sentence, and the notes on what the crawl covers.
- Inside event handlers, read `useCrawlStore.getState()` for anything the component doesn't already select.

## Effects and Motion

- Reset a stored frame id when an effect's cleanup cancels it. Strict Mode mounts effects twice in development, and a stale id stops later draws from being scheduled.
- Animate in script only on a canvas, or for values CSS can't animate, such as the landing silk's sway. `map.md` covers those loops.
- Respect `prefers-reduced-motion`, with `useMediaQuery(REDUCED_MOTION_QUERY)` while rendering and `prefersReducedMotion()` elsewhere.
