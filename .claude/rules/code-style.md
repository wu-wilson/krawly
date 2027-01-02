---
paths:
  - "client/**/*.ts"
  - "client/**/*.tsx"
  - "server/**/*.ts"
---

# Code Style

- Prefer `interface` for object shapes, and `type` for unions and intersections.
- Component files are PascalCase. Utility and hook files are camelCase.
- Event handlers are `handle{Event}`, like `handleShowInGraph`.
- Name animation timings as constants, next to the code that uses them.
- Group imports with a blank line between groups, in this order: React and third-party libraries, components, hooks and stores, utils and engine modules, then types (using `import type`).
