# Photographs

Use [WORKER_CARD.md](WORKER_CARD.md) for university work. The image records in
`data/images.json` (places) and `data/programme-images.json` (disciplines) are
shared by all country, university and programme adapters.

Every university header uses a photograph stored under `src/assets/img/`. A
country's region shows a stored photograph of that place, or drawn hills when
there is none; never a photograph of somewhere else. The build never loads an
image from another host. Never use a logo, map or event banner as a photograph.

## Photographs behind degrees

A degree shows a photograph that fits its topic, or its subject's drawn emblem.
The order is: the university's own, one from the same country, one from the same
region, one from elsewhere, the emblem. Campus views stay on the university's
page.

- Look at the photograph before labelling it. File names mislead.
- `topics` holds what the picture shows, main topic first, from the list in
  `data/photo-topics.json`.
- `place` is a country code (or `africa`), and `institution` a university's key.
  Record them only when the source or the picture makes them certain.
- `description` says in plain words what is in the picture. It is the alt text.
- `words`, `general` and `fields` in `data/photo-topics.json` turn a degree's
  name into topics. `best` topics are tried before `also`. A row with an empty
  `best` gives the emblem. If a degree shows the wrong thing, fix the photo's
  topics or the row, not the page.
- `src/lib/programme-topics.mjs` reads that table and
  `src/lib/programme-imagery.mjs` chooses. `npm run check` fails when a degree's
  photograph, or a spare offered for it, does not match.
- The emblems are `src/assets/img/emblems/<field>.svg`, one per subject field.
  They are our own drawings and need no credit.

Keep the local file (`src`), source URL (`page`), author and licence for every
photograph. The credit sits behind the small "i" on the picture
(`src/lib/photo-credit.mjs`) and on `/credits/`. Put the "i" beside a card's
link, never inside it.

## Repeats

A photograph may be reused on different pages. Do not show the same photograph
twice on one page, including a different resolution of it. Discovery and planner
results show twelve at a time. Each card lists spare photographs that also fit its
degree; when all are taken it shows the emblem, which may repeat.

## Files

Store WebP files cropped to 16:10 with metadata removed and an sRGB profile.
Programme photos use 480/720/960-pixel variants where the source is large enough;
country photographs may be up to 1440 pixels wide and university photographs up to
1200. Encode each file once: every version stays in the repository's history. Never enlarge a small source.
Keep each file under 300 kB. `scripts/lib/image-standard.mjs` defines the limits
and provides `normalise()`; `scripts/optimize-images.mjs` can update older files.
The build itself uses Node's standard library only; `sharp` is an authoring tool.

`npm run check` validates credit records, local files, responsive variants,
programme coverage, credits, topics, photo reuse and card-text contrast. Its
built-page check also rejects remote images in deferred slides, card chunks and
client data. `npm run check -- --full` is the release gate.
