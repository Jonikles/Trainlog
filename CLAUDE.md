# Trainlog (repo: Gym-Tracker)

Mobile-only installable web app (PWA) for logging gym workouts and runs. Single user, no accounts.
All data lives in the browser's IndexedDB on the phone; the server side is two Vercel functions.

## Facts that are easy to get wrong

- The IndexedDB name is `GymTrackerDB` and must never change: renaming it starts an empty database.
- App updates must never remove or rewrite the user's routines, templates, custom exercises or workouts. Startup code may only add. src/db/keepsUserData.test.ts checks this; never weaken or delete it, and add any new user table to it. `npm run build` runs the tests, so Vercel won't deploy a version that fails them.
- Schema changes go in `src/db/index.ts` as a new `this.version(n)` block. Never edit an old one.
- `initializeDatabase()` in `src/db/migrations.ts` runs on every app start, so everything in it must
  be safe to run again and cheap.
- Device-only settings (`DEVICE_SETTING_KEYS` in `src/types/settings.ts`: the Garmin key and the
  backup key) are never exported, imported or reset.
- `api/*.ts` only runs on Vercel. Under `npm run dev` (port 3000) cloud backup and Garmin sync fail.
- Pages are loaded with `import().then(m => m.X)` in `src/App.tsx`, so `knip` reports every page
  component as an unused export. Those are false positives.
- Dark theme only, phone layout only. There is no desktop layout and no light mode.
- Node here is 20.10: `knip` is pinned to 5.33.3 and `vitest` to 3.x because newer ones need a
  newer Node or Vite.

## Layout

- `src/db/` schema, seed, startup migrations
- `src/hooks/` `useX()` live-query read hooks plus the async write functions for the same table
- `src/utils/` logic with no React in it (PRs, streaks, run stats, backup, Garmin sync)
- `src/data/` static data (exercise families, progressions, run plans, strength standards)
- `src/components/<area>/` and `src/pages/` UI, one CSS module per component
- `api/backup.ts`, `api/garmin.ts` Vercel functions

## Commands

- `npm run build` type-check and build. Must pass before any commit.
- `npm run lint` everyday lint. Must stay at zero messages.
- `npm run lint:review` strict lint for reviews: type-aware rules plus size and complexity limits.
  It is a list of places to look, not a gate.
- `npm run knip` unused files, exports and dependencies.
- `npm run analyze` build and write `dist/bundle-report.html`.
- `npm test` vitest. Tests sit next to the code as `*.test.ts`.
  Code that reads the database can be tested by importing `fake-indexeddb/auto` first
  (see `src/utils/workoutData.test.ts`).

## Code review standard

A finding needs all four:

1. File and line.
2. What is wrong, in one sentence.
3. A concrete cost: a wrong result, lost data, a slow path on the phone, logic duplicated in
   named places, or code that cannot be changed safely (say why).
4. Severity: **high** (wrong results or data loss), **medium** (slow, or a likely source of future
   bugs), **low** (cleanup).

Not findings: naming or formatting taste, "could be more idiomatic", a long file that reads fine,
and anything a tool reports that has no cost when you look at it.

Read each area in full before reporting on it. Check a suspected bug against the code that calls
it before calling it a bug, and say when something was not verified by running it.

## Changing code

- Behaviour-preserving cleanups need a test on the logic first. If the logic is inside a component
  or a hook, move it to `src/utils/` as a pure function and test it there.
- One concern per commit. Do not mix a cleanup with a behaviour change.
- Comments explain why, not what.
- Every screen uses `PageHeader` (back, title, one primary action, everything else in its more
  menu) and every list uses `FilterBar` (search plus a filter sheet with removable chips), both
  in `src/components/common/`. Use `Segmented` for small option pickers and `PeriodPicker` for
  time ranges. Do not build a one-off header, back button or filter row.
