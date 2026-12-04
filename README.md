# The Great Beyond — Grand Concourse Zero (`greatbeyond.raggiesoft.com`)

Official concourse portal, interactive arrivals and departures split-flap board, illustrated handcrafted stop-motion district guide, Stationmaster's Ledger, and **The Great Beyond Library** gateway across the RaggieSoft / Ocean View Archives / RaggieSoft Story Crossroads literary universe—curated by **The Timekeeper**.

## Architecture

- **Stack:** Zero-dependency Node.js ES Module static site generator (`scripts/build.mjs` -> `dist/`).
- **Companion Library Shelf:** Links bidirectionally with `https://books.raggiesoft.com/great-beyond` and every volume's **"Where They Lived in Life"** companion novels.
- **Build & Preview:**
  - `npm run build` — Compiles static HTML5, hashed CSS/JS assets, `/api/concourse.json`, `sitemap.xml`, `robots.txt`, IndexNow key, and `404.html` into `dist/`.
  - `npm run dev` — Builds `dist/` and starts a local preview server.

## Licensing

- **Source Code:** MIT License (`LICENSE`).
- **Creative Prose, Characters, & Stop-Motion Artwork:** CC BY-SA 4.0 (commercial licensing via `https://raggiesoft.com/raggiesoft-media/licensing/commercial`).
