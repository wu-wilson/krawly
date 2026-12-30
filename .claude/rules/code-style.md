---
paths:
  - "client/**/*.ts"
  - "client/**/*.tsx"
  - "server/**/*.ts"
---

# Code Style

## TypeScript

- Prefer `interface` for object shapes, and `type` for unions and intersections.
- Prefer pure functions, and early returns over deeply nested conditionals.

## React Components

- Write components as `const` arrow functions typed `React.FC<Props>`. `React.FC` can't type a generic one, so write those as `const X = <T extends string>(props: XProps<T>): React.ReactElement`.
- TypeScript accepts a `React.FC` with a forgotten `return`, so `client/src/react-types.ts` bans `undefined` as a return value and `noImplicitReturns` covers class `render` methods. Keep the file `.ts`, since `skipLibCheck` would hide errors in a `.d.ts`. To return only `children`, write `children ?? null`.
- `ErrorBoundary` is the one class, since React has no hook for it. It also stops the crawl, which runs outside React and would carry on behind the error page.
- Name the props interface `{ComponentName}Props` and put it above the component. File-level constants go between the two, and private sub-components and helpers go after the component.
- When a parent needs a DOM ref, take `ref` as a prop.
- Wrap a component in `React.memo<Props>` (with a `displayName`) only when a parent re-renders it often with unchanged props.
- Extract sub-components or custom hooks when a component exceeds ~150 lines, and a hook when its logic exceeds ~20 lines or is reused.

## Naming

- Component files are PascalCase. Utility and hook files are camelCase.
- Event handlers are `handle{Event}`, like `handleShowInGraph`.

## Imports

- Group with a blank line between groups, in this order: React and third-party libraries, components, hooks and stores, utils and engine modules, then types (using `import type`).

## Error Handling

- Wrap async operations in try/catch with meaningful error messages, and surface errors that affect the visitor in the UI.
