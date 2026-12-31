# Owner decisions, 24 December 2026

The owner settled these one at a time. Where they differ from GitHub issue #83 or
any other document here, **these win**. Do not reopen them; ask the owner only when
something new does not fit.

## Work order

**New universities are paused.** Work in this order:

1. **Done:** data format, stronger checks and new pages.
2. **Done:** the 23 December batch is sorted into its own fields.
3. **Done:** the thin countries, how you learn there and how you apply (#401).
4. **Start here:** the eight facts for every remaining degree (#402), then the nearly
   empty universities (#403). `npm run worklist` names them.
5. New universities again, only when they pass the checks. Start with the
   `removed-until-evidence-found` entries in `data/research-queue.json`.

## What the site is

A brochure for possibilities, not a tool that puts students off. One job per level:

| Page | Question it answers |
|---|---|
| World | Where could I go? |
| Country | What is it like to live, learn and apply there? |
| University | Why this one? |
| Degree | What would I study, and how do I get in? |

- **Country:** one to five regions based on where universities are. Tapping one shows
  its universities. Then how you learn and how you apply. No university pitches, no
  costs up front. Leave out any section with nothing to say.
- **Degree:** a dashboard of tiles. Each gives a quick look of about 25 words. Where
  there is more, its page corner lifts and a side panel opens, starting with the
  tile's own words. A tile never opens on sources, a lone link or its own words again:
  sources are one line under the tiles. One official link per page, at the top.
- **Dates:** a branch, left to right, true to scale. Green above is news coming to the
  student, red below is something they do. A solid stop is a hard deadline.
- **Welcome:** "Where's home?" and currency, with optional citizenship (more than
  one allowed). It can be skipped. Default: Denmark and kroner. The globe turns to
  the student's home. Nothing else is added to the globe.
- No degree counts.

## A university belongs only if it has all four

1. A full first degree taught in English.
2. Places for international students.
3. The IB Diploma accepted.
4. A published fee and way to apply.

## A finished degree has eight facts

Hook (one sentence, up to 25 words), what you'd study (up to 60 words), what the IB
needs to look like, how places are decided, length and start, closing date, yearly
fee, official page.

- **Careers** is a welcome extra, from what the university says about its own
  graduates. Leave it out if there is nothing.
- **A gap** is recorded in the data with the date you checked. Students see "Ask the
  university", never "not published".
- **Notes:** up to 30 words each, on one topic, such as fees, housing, English or
  documents.
- **Where each fact is stored,** with an example: [DATA_MODEL.md](DATA_MODEL.md).

## Rules for the data

- **Each fact lives once,** at the highest level where it is true for everything
  below. Country passes to university, university to degree, one fact at a time. The
  closest level with its own evidence wins. A note about one degree stays on it.
- **IB requirements** are points, subjects, levels and grades in fixed fields, for the
  "My grades" lights: green meets them, red not yet, yellow unknown. A scoring
  weight is not a requirement. Record "two of these three" as a choice.
- **Fees** are amount, currency, period, year and who pays it. Never show an EU fee to
  someone it may not apply to. Pages lead with kroner beside the official amount.
  `node scripts/refresh-rates.mjs` refreshes the exchange rates from the European Central Bank.
- **Fixed lists;** ask the owner before adding to one:
  - University: University, Technical university, Applied sciences, Business school,
    Arts school, Liberal arts college. Public or private is a separate fact.
  - Degree: Bachelor's, Professional bachelor's, Integrated master's, Professional
    degree. Keep the official title as well.
  - Apply through: one shared list of systems, plus "Direct to the university".
- **How places are decided** is an icon with a word for each thing that counts.
- **Photos** must fit the degree's topic. In order: the university's own, one taken in
  the same region, one from elsewhere, a drawn emblem. Record the topic and place.
  Credits sit behind a small icon. Campus views belong on the university's page.

## Going live

Batches that pass every check go live by themselves. Tell the owner only about the
ones that fail. Never weaken a check to make a batch pass.

- `npm run check` compares each changed degree with main. It fails on admissions text
  in a description, a missing or lost fact, a text over its limit, a value outside a
  fixed list, copied notes, "not published" and a non-EU closing date no page would
  show. Old gaps go on the work list (`npm run worklist`).
- It cannot tell whether a fact is true. The source link and the date checked are
  what a person can follow.
- **A new university** needs evidence for all four conditions above, in `belongs`: the
  page, its own words and the date checked.
- **The pause** is the sentence "New universities are paused." under Work order. While
  it stands, the check refuses every new university. To lift it, the owner changes
  "paused" to "open" there, in a change of its own.

## Always true

- **Who it is for:** IB students at a school in Denmark. Most are not Danish, so never
  write as if Denmark is home. Counsellors and families read it too.
- **Never** predict a student's chances, rank universities, or store anything that
  identifies a student. "My grades" and home settings stay on the student's device.
- **Never invent a fact.** A missing one is honest. That includes guesses such as
  "typical courses in a degree of this kind": write only what the page says about this degree. Only a person may mark a source
  as verified, and not the person who recorded it.
- **Everyone can use it:** by phone, by keyboard and at 200% zoom. Colour is never the
  only signal, and motion respects the reduced-motion setting. The globe may move,
  with its pause button. The list of places always works without the globe.
- **Every degree** lives at `/universities/<university>/<degree>/`. If an address must
  change, record the old one in `movedFrom` so shared links still work.
