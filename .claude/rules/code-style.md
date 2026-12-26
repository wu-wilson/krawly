---
paths:
  - "client/**/*.ts"
  - "client/**/*.tsx"
  - "server/**/*.ts"
---

# Code Style

## TypeScript

- Strict mode enabled in both client and server. No `any` — use `unknown` with type narrowing or define an explicit type. Prefer `interface` for object shapes, `type` for unions and intersections.

## React Components

- Functional components only — `const` arrow functions with `React.FC<Props>`. The one class is `ErrorBoundary`, which React has no hook for. When a parent needs a DOM ref, take `ref` as a prop. Generic components, which `React.FC` can't type, are written as `const X = <T extends string>(props: XProps<T>): React.ReactElement`. Wrap a component in `React.memo<Props>` (with a `displayName`) only when a parent re-renders it often with unchanged props.
- Props interfaces are named `{ComponentName}Props` and sit above the component, with file-level constants between them and private sub-components and helpers after it.
- If a component exceeds ~150 lines, extract sub-components or custom hooks.
- Extract hooks when logic exceeds ~20 lines or is reused across components.
- Name event handlers `handle{Event}` (e.g., `handleShowInGraph`).

## Naming & Files

- PascalCase for component files, camelCase for utility and hook files.

## Exports

- Named exports only. The exceptions are `vite.config.ts` and `.railway/railway.ts`, which must default-export.

## Imports

- Group with blank lines between groups: React and third-party libraries → Components → Hooks and stores → Utils and engine modules → Types (using `import type`).

## Code Patterns

- Prefer pure functions. Use early returns instead of deeply nested conditionals.
- Wrap async operations in try/catch with meaningful error messages, and surface errors that affect the visitor in the UI.
