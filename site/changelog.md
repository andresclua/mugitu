## 0.0.3 · December 8, 2026

- **Scroll markers are their own import.** `markers: true` now needs `import 'mugitu/markers'`, the same way `pin` and `snap` work, and throws a clear error without it. Markers are a debugging aid, so production bundles no longer carry them: `mugitu/scroll` drops from 3.9 kB to 3.4 kB.

## 0.0.2 · December 8, 2026

- The npm page shows the new README: logo, links, badges and every module with its size. No code changes.

## 0.0.1 · December 7, 2026

The first release. A 10 kB core with tweens, sequences, easing, scope and responsive, plus one import per feature:

- `mugitu/scroll`, `mugitu/pin` and `mugitu/snap` for scroll-driven animation
- `mugitu/split` and `mugitu/text` for text
- `mugitu/alter` for layout changes
- `mugitu/svg` and `mugitu/path` for shapes and motion paths
- `mugitu/drag`, `mugitu/gesture` and `mugitu/physics` for interaction
- `mugitu/auto` for animation from HTML `data-` attributes
- `mugitu/react` for the `useMugitu` hook, and `mugitu/utils` for helpers

TypeScript types ship with the package.
