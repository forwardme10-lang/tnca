# Tamil Nadu Cycling Association — website

Static website for the Tamil Nadu Cycling Association (TNCA), the state governing body for road, track, mountain bike and para cycling in Tamil Nadu.

## Structure

- `index.html` — home page
- `about.html`, `disciplines.html`, `events.html`, `news.html`, `gallery.html`, `membership.html`, `contact.html`
- `css/style.css` — the single stylesheet (design tokens at the top under `:root`)
- `js/main.js` — menu, countdown, event filters, discipline hover list, gallery lightbox, contact form
- `images/` — photos and logos

No build step. Open `index.html` in a browser or serve the folder with any static host.

## Editing content

- **Next event and countdown:** the `next-card` block in `index.html` and the `timing` block in `events.html`; change the `data-date` attribute on `#countdown`.
- **Calendar:** the `startlist` lists in `index.html` and `events.html`; each row carries a `data-cat` of `road`, `track`, `mtb` or `open` for the filters.
- **News:** the `story-lead` and `story-list` blocks in `index.html` and `news.html`.
- **Gallery:** add photos to `images/gallery/` and a matching `<button>` in the `gallery-grid`.
- **Statistics:** the `hero-stats` and `stats` blocks; `data-count` drives the count-up animation.

## Pages added in the content merge (Nov 2026)

- `results.html` — 2025 medal tally, medal tables (`TRACK_2025`, `MTB_2025`, `TAC_MEDALS` in the build script), awards and the 2021–25 growth chart (`GROWTH`).
- `track-asia-cup.html` — Track Asia Cup 2026 event report: schedule, build-up, medals, support.
- `development.html` — rider, coach and technical-official programmes (`RIDER_PROGS`, `COACH_PROGS`, `OFFICIAL_PROGS`).
- `documents.html` — circulars and downloads (`DOCS`, currently linking to the PDFs on the old site) and the road / track / MTB rules summary (`RULES`).
- `membership.html#register` — rider registration form; submitting opens an email to the office with every field filled in.
- Office bearers, CFI and SDAT officials and coaches live in `TNCA_EXEC`, `CFI_EXEC`, `SDAT_EXEC`, `COACHES`; member associations in `MEMBERS`.

## Content carried over from the old site (Dec 2026)

- `docs/` — the General Body Meeting 2026 annual report and the 60 Years of TNCA brochure, now hosted here (the Track Asia Cup handbook is not on the old site and stays "on request").
- `images/people/` — portraits of the TNCA office bearers, CFI and SDAT officials and the SDAT coaches, shown on `about.html` and `development.html`.
- `images/tac/` — Track Asia Cup 2026 photos (launch, arrivals, opening ceremony, racing, podiums), used on `track-asia-cup.html` and `gallery.html`.
- `images/highlights/` — championship, award and event photos used for the home-page highlights, completed events, news and gallery.
- `images/rules/` — discipline photos for the rules cards on `documents.html`.
- Home: 60th-anniversary film (hosted on Cloudinary by the old site), podium highlights, and the Junior / Collegiate / Adult "Start your cycling journey" cards.
- About: full About TNCA text, Mission and Vision statements, network statistics.
- Events: completed events archive (`#completed`) and the note that the 2026 calendar is being finalised.

Photos were resized to at most 1600 px wide; the originals are on the old site.
