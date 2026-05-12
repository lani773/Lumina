## 2026-05-12 - Next.js Migration & Micro-UX Polish
**Learning:** Migrating from Vite to Next.js requires careful handling of client-side hooks and absolute imports. Micro-UX improvements like copy feedback and keyboard accessibility significantly improve the "feel" of the app.
**Action:** Always ensure interactive elements are keyboard-accessible (tabIndex) and provide immediate visual feedback for async/clipboard actions.

## 2026-05-12 - TypeScript Strictness in Next.js
**Learning:** Next.js build process is stricter about TypeScript types than Vite's default dev server. Migrating requires resolving nullability and missing property issues that might have been ignored in the previous setup.
**Action:** Always run a full production build (next build) to catch type errors that don't appear in the IDE or dev mode.
