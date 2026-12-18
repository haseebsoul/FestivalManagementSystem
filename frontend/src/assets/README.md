# Festival visual assets

All visual and font assets are served locally. The frontend does not load remote fonts or hot-linked images.

## Brand

| Path | Bytes | Purpose |
|---|---:|---|
| `brand/logo-mark.svg` | 320 | Folded-ribbon F mark |
| `brand/logo-full.svg` | 520 | Festival full wordmark |
| `brand/logo-mono-oat.svg` | 376 | Oat monochrome logo for dark surfaces |
| `brand/p27-mark.svg` | 521 | Previous P27 mark retained for legacy views |
| `brand/social-card.svg` | 1,614 | 1200 × 630 social preview artwork |
| `../public/favicon.svg` | 281 | Browser favicon |

## Festival and event illustrations

| Path | Bytes | Purpose |
|---|---:|---|
| `festival/hero-ribbon.jpg` | 62,592 | Firefly hero poster, 1500 × 844 |
| `festival/hero-ribbon.svg` | 3,185 | Layered local SVG fallback for the hero |
| `festival/festival-orbit.svg` | 1,161 | Legacy festival art |
| `events/robotics-lab-frame.svg` | 1,083 | Legacy robotics illustration |
| `illustrations/campus-tech-abstract.svg` | 790 | Legacy campus illustration |

The Firefly image is JPEG and retains its correct `.jpg` extension. It is below the requested 200 KB cap. The procedural SVG remains the fallback. No WebGL scene is imported.

## Self-hosted Fontsource webfonts

| Path | Bytes | Purpose |
|---|---:|---|
| `fonts/anton-latin-400-normal.woff2` | 18,612 | Display headlines |
| `fonts/manrope-latin-400-normal.woff2` | 14,404 | Body/UI regular |
| `fonts/manrope-latin-500-normal.woff2` | 14,336 | Medium UI |
| `fonts/manrope-latin-600-normal.woff2` | 14,352 | Semibold UI |
| `fonts/manrope-latin-700-normal.woff2` | 14,456 | Bold UI/headings |
| `fonts/jetbrains-mono-latin-400-normal.woff2` | 21,168 | Dates, IDs and numeric values |
| `fonts/jetbrains-mono-latin-500-normal.woff2` | 21,832 | Emphasized monospace values |
| `fonts/FONT-LICENSES.txt` | 13,680 | Upstream SIL Open Font License notices |

Fonts are loaded through local `@font-face` declarations using `font-display: swap`. Fontsource npm packages were not added because the npm registry was unavailable; equivalent Fontsource binary files are bundled directly and licensed.

## Owner-replaceable photographic assets

These filenames are reserved for later owner-supplied optimized photos. They are not currently present in the repository.

- `festival/hero-ribbon.webp` — optional 1600px desktop replacement, under 200 KB.
- `festival/hero-ribbon-mobile.webp` — optional 900px mobile replacement, under 200 KB.
- `events/event-01.webp` through `events/event-08.webp` — optional 1280 × 800 event-cover photos, each under 200 KB.

The site currently uses local procedural art for event cards, so no remote source or missing raster import is required.

## Previously licensed Adobe Stock picks

The following five free-tier Adobe Stock assets were identified and licensing/download requests were completed earlier. Their binary files were not transferred into the repository, so none is considered shipped. The owner may retrieve licensed files and place them at these exact paths:

| Destination | Adobe Stock ID |
|---|---:|
| `festival/campus-students.jpg` | 165226662 |
| `events/robotics-team.jpg` | 647536284 |
| `events/conference-audience.jpg` | 455870786 |
| `events/computer-lab.jpg` | 481545397 |
| `festival/campus-building.jpg` | 220749432 |

Retain Adobe license receipts and IDs with the project. Do not replace these with paid/Core assets without owner approval.
