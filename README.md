# Trainlog

A phone app for logging gym workouts and runs. It installs to the home screen from the browser
(a PWA), works offline, and keeps all data on the phone. There are no accounts.

This is a personal project, published as-is. It is not looking for contributions, and issues or
pull requests may go unanswered. You are welcome to fork it and run your own copy.

## What it does

- **Workouts:** log sets with weight, reps or time, including warmups, supersets, drop sets,
  myo-reps and partials. Edit past workouts and compare two of them.
- **Templates and routines:** save workouts as templates and arrange them into a weekly or a
  rolling routine, with a calendar of what was done, skipped or missed.
- **Records:** weight, reps and estimated one-rep-max records per exercise, worked out from the
  logged sets.
- **Progressions:** bodyweight skill progressions (levels of an exercise) with level-up tracking.
- **Running:** a run timer, manual entries, training plans, and optional sync of runs from Garmin.
- **Stats:** weekly volume, workout frequency, muscle group distribution, streaks and
  strength standards; each exercise's page has its own charts and record history.
- **Reminders:** notes left on an exercise that come up the next time you do it.
- **Backup:** export and import as a file, plus optional automatic cloud backup.

It is built for a phone screen only, with a dark theme only.

## Run it locally

Needs Node 20 or newer.

```sh
npm install
npm run dev      # http://localhost:3000
```

Cloud backup and Garmin sync do not work under `npm run dev`, because they need the server
functions in `api/`, which only run on Vercel.

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Type-check and build into `dist/` |
| `npm test` | Run the unit tests |
| `npm run lint` | Lint |
| `npm run lint:review` | Stricter lint used for code reviews |
| `npm run knip` | Find unused files, exports and dependencies |
| `npm run analyze` | Build and write a bundle size report to `dist/bundle-report.html` |

## Deploy your own

The app is a static site plus two optional server functions, set up for [Vercel](https://vercel.com).
Import the repository there and it deploys without further settings. The app itself works
without either function.

**Cloud backup** (`api/backup.ts`) keeps one snapshot per day, the newest 30, so the data survives
the app being removed from the phone:

1. In the Vercel project, create a Blob store with **private** access and connect it to the project.
2. Add an environment variable `BACKUP_SECRET` with a long random value, then redeploy.
3. Enter the same value in the app under Settings, Backup.

**Garmin sync** (`api/garmin.ts`) needs no server settings. It relays requests to Garmin's
Personal API using your own Personal API key, which you enter in the app and which is not stored
on the server.

## How it is built

React 19, TypeScript and Vite. Data is stored in IndexedDB through Dexie. Charts use Recharts.

- `src/db/` database schema, starting data and migrations
- `src/hooks/` reading and writing data
- `src/utils/` logic without any UI (records, streaks, run statistics, backup, Garmin sync)
- `src/data/` built-in exercises, progressions and run plans
- `src/components/`, `src/pages/` the screens
- `api/` the two Vercel functions

`CLAUDE.md` holds the project's working notes and conventions.

## Security

To report a security problem, use GitHub's private vulnerability reporting on this repository
(Security tab, Report a vulnerability) rather than a public issue.

## License

[MIT](LICENSE)
