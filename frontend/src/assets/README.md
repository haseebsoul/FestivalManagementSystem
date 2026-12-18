# Festival visual assets

The repository contains lightweight, local SVG artwork so the frontend has stable assets without relying on hot-linked preview images.

## Local artwork

- `brand/p27-mark.svg` — P27 identity mark.
- `festival/festival-orbit.svg` — festival hero / editorial geometric artwork.
- `events/robotics-lab-frame.svg` — technology-event placeholder illustration.
- `illustrations/campus-tech-abstract.svg` — campus / technology decorative illustration.

These SVGs are original geometric placeholders using the Oat / Emerald / Coral palette. They are not photographs.

## Adobe Stock free-photo acquisitions

The following Adobe Stock results were returned with the `free` pricing tier and licensed/download requests were completed. The binary files could not be transferred into GitHub from this connector session, so they are not yet committed. Download the full-resolution licensed files from the Adobe Stock account and place them in the paths below.

| Suggested local file | Adobe Stock asset ID | Result title | Stock search |
|---|---:|---|---|
| `festival/campus-students.jpg` | 165226662 | View on cheerful students sitting on grass on sunny day | https://stock.adobe.com/search?k=165226662 |
| `events/robotics-team.jpg` | 647536284 | Group of young people doing experiments in robotics in a laboratory | https://stock.adobe.com/search?k=647536284 |
| `events/conference-audience.jpg` | 455870786 | Audience watching speakers talking on stage | https://stock.adobe.com/search?k=455870786 |
| `events/computer-lab.jpg` | 481545397 | Students using computers in the lab | https://stock.adobe.com/search?k=481545397 |
| `festival/campus-building.jpg` | 220749432 | The School buildings | https://stock.adobe.com/search?k=220749432 |

Only free-tier search results were selected. Do not substitute a Core/paid asset. Keep the Adobe license receipts and asset IDs with the project records.

## Integration note

When the licensed binaries are downloaded, update the relevant JSX/CSS to use the local files; do not hot-link Adobe thumbnail URLs. The existing SVG assets remain valid fallbacks.
