# Local asset inventory

All visual assets and fonts used by the frontend are stored in this repository. Application imagery and fonts are not hotlinked.

## Shipped files

| File (relative to `frontend/`) | Bytes | Purpose |
|---|---:|---|
| `public/favicon.svg` | 281 | Browser favicon using the folded-ribbon mark. |
| `src/assets/brand/logo-full.svg` | 520 | Full Festival wordmark for light surfaces. |
| `src/assets/brand/logo-mark.svg` | 320 | Standalone pleated-ribbon F brand mark. |
| `src/assets/brand/logo-mono-oat.svg` | 376 | Oat monochrome wordmark for dark emerald surfaces. |
| `src/assets/brand/p27-mark.svg` | 521 | Retained P27 brand mark for legacy references. |
| `src/assets/brand/social-card.svg` | 1,576 | Local 1200 by 630 social preview artwork. |
| `src/assets/events/event-cover-01.svg` | 458 | Deterministic local event illustration, variant 01. |
| `src/assets/events/event-cover-02.svg` | 561 | Deterministic local event illustration, variant 02. |
| `src/assets/events/event-cover-03.svg` | 490 | Deterministic local event illustration, variant 03. |
| `src/assets/events/event-cover-04.svg` | 536 | Deterministic local event illustration, variant 04. |
| `src/assets/events/event-cover-05.svg` | 459 | Deterministic local event illustration, variant 05. |
| `src/assets/events/event-cover-06.svg` | 624 | Deterministic local event illustration, variant 06. |
| `src/assets/events/event-cover-07.svg` | 1,600 | Deterministic local sound-wave cover, variant 07. |
| `src/assets/events/event-cover-08.svg` | 1,546 | Deterministic local geometric competition cover, variant 08. |
| `src/assets/events/robotics-lab-frame.svg` | 1,083 | Legacy robotics illustration retained for local use. |
| `src/assets/festival/festival-orbit.svg` | 1,161 | Festival ornament retained as a local vector asset. |
| `src/assets/festival/hero-ribbon.jpg` | 62,592 | Selected Adobe Firefly hero poster, 1500 by 844 JPEG. |
| `src/assets/festival/hero-ribbon.svg` | 3,185 | Layered procedural ribbon fallback for the hero. |
| `src/assets/fonts/anton-latin-400-normal.woff2` | 18,612 | Self-hosted condensed display typeface. |
| `src/assets/fonts/jetbrains-mono-latin-400-normal.woff2` | 21,168 | Self-hosted monospace for dates, IDs and numeric values. |
| `src/assets/fonts/jetbrains-mono-latin-500-normal.woff2` | 21,832 | Self-hosted medium monospace weight. |
| `src/assets/fonts/manrope-latin-400-normal.woff2` | 14,404 | Self-hosted body/UI regular weight. |
| `src/assets/fonts/manrope-latin-500-normal.woff2` | 14,336 | Self-hosted body/UI medium weight. |
| `src/assets/fonts/manrope-latin-600-normal.woff2` | 14,352 | Self-hosted body/UI semibold weight. |
| `src/assets/fonts/manrope-latin-700-normal.woff2` | 14,456 | Self-hosted body/UI bold weight. |
| `src/assets/fonts/FONT-LICENSES.txt` | 13,680 | Upstream SIL Open Font License notices for bundled webfonts. |
| `src/assets/illustrations/campus-tech-abstract.svg` | 790 | Abstract campus technology illustration retained for local pages. |

## Cover selection

`src/components/events/EventCard.jsx` imports eight local SVG covers and selects one deterministically from an event's code, id or title. The SVG files use a 16:10 viewBox and can be replaced independently without changing the event API.

## Owner-replaceable photography filenames

The following are reserved drop-in photography names; they are not currently imported and should be added only when approved local image files are available:

- `src/assets/festival/hero-ribbon.webp` — preferred 1600px desktop hero image, target below 200 KB.
- `src/assets/festival/hero-ribbon-mobile.webp` — 900px mobile crop, target below 200 KB.
- `src/assets/events/event-01.webp` through `src/assets/events/event-08.webp` — 1280 × 800 event photographs, each below 200 KB.

To switch from procedural illustrations to those WebP files, update the corresponding imports in `src/components/landing/HeroRibbon.jsx` and `src/components/events/EventCard.jsx`; do not hotlink remote URLs. The currently shipped Firefly hero image is JPEG, not WebP, and retains the correct `.jpg` extension. Its vector fallback remains available.

## Adobe Stock reference notes

Five no-cost Adobe Stock results were previously licensed/requested but their image binaries were not transferred into this repository. They are not shipped application assets. Preserve the Adobe license records if those files are later retrieved; do not substitute paid/Core assets without explicit approval.
