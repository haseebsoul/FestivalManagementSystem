# Test Evidence — Task 3 (P27)

Verified locally on 2026-12-20 (sandbox, memory-Mongo replica set):

| Command | Result |
|---|---|
| `TMPDIR=$HOME/workspace/.fms-tmp npm --prefix backend test` | **130/130 pass**, 22 suites, 0 fail |
| `npm --prefix frontend test -- --run` | **34/34 pass**, 9 files |
| `npm --prefix frontend run build` | **pass** (Vite production build) |
| `git diff --check` | clean (re-run at handoff) |

Notes:
- `TMPDIR` on the large disk is required in the sandbox because `/tmp` is
  512 MB and memory-Mongo replica sets fill it; backend test concurrency is
  capped at 2 in `backend/package.json` for the same reason.
- Targeted runs during the sweep: phase1 scheduling + phase7 appeals/audit
  19/19; directive + judges 9/9 (after fixing two test-fixture mistakes).
- Responsive verification: headless Chromium (Playwright) against the
  local production build + memory-Mongo backend seeded with representative
  data. 35 pages (public, participant, organizer, admin, judge) x widths
  375/768/1280/1440 = **140 checks, 0 page-level horizontal overflow**;
  screenshots at 375 and 1440 visually reviewed. Visual bugs found and
  fixed: undefined CSS variables making the admin Task 3 active tab
  unreadable, events search label overlapping its placeholder (missing
  global `.fms-sr-only`), hero caption clipped at desktop, public footer
  column overflow at 768 (and a 375 regression from that fix, re-fixed),
  cramped results version selector, organizer search double border.
  Hero/marquee bleed is intentional clipped editorial design.
- Event posters: 12 seeded published events each with a self-contained
  SVG poster in `frontend/public/events/`; all 12 poster URLs return 200
  and load in catalogue/details/program/featured cards. Seed script
  verified idempotent locally (second run created no duplicates:
  18 events / 15 sessions / 21 judge assignments unchanged).
- Task 3 editorial design: exact tokens `--bg-sidebar:#0D332B`,
  `--bg-canvas:#F6F2EA`, `--bg-card:#FCFBF8`, `--bg-input:#F3EFE7`,
  `--border-subtle:#E2DCD0`, `--border-input:#DCD5C9`,
  `--accent-primary:#E27A4C`, `--text-primary:#1A1F1D`,
  `--text-muted:#626864`, `--nav-active-bg:rgba(255,255,255,.08)`
  applied to Task 3 surfaces + shared shell only; Task 1/2 UI untouched
  per owner note. Contrast: accent CTA 5.66:1, active sub-nav pill
  13.77:1, muted text on card 5.51:1.
- Live deployment was checked read-only on 2026-12-20: frontend/backend
  healthy but serving the pre-fix build with test data. No live mutation.
