# University worker card

Read [DECISIONS.md](DECISIONS.md) first: it sets the work order, what a finished
degree contains and which universities belong, and it wins over this card. **New
universities are paused.** Save completed records as you go; work in country batches.

## The job in front of you

- **A thin country (#401):** fill `learn` and `apply` in `data/countries/<code>.json`.
  Two or three short points on how you learn there, one on how you apply. Put the
  full fact and its source in the record first; `from` names that field. No fees,
  dates or points. If the country is truly the same as its neighbours, say what a
  student would notice, not a slogan.
- **The eight facts (#402):** fill the degree fields in [DATA_MODEL.md](DATA_MODEL.md).
  Looked and found nothing: put today's date in `gaps`.
- **A nearly empty university (#403):** confirm the four conditions on its own site,
  then finish one degree. If it does not fit, remove it and record why in
  `data/research-queue.json`.

## Fill the record

- Identity: existing institution key, official name, country, city/campuses,
  recognition, intake, checked date, short summary and targeted official handoff.
  Check existing names and mergers before creating an identity.
- Scope: `listed` covers every relevant English-taught first-year degree;
  `catalogue` links the undergraduate listing with sourced faculties/flagships;
  `none` records affirmative evidence of no eligible provision, for internal use.
- Entry: IB Diploma and Course Results separately, points, subjects/levels/grades,
  English proof, tests/portfolio/interview, and how places are ranked. Keep an
  entry requirement separate from a past cut-off or a selection factor.
- Applying: portal/route, applicant group, opening/closing dates, predicted and
  final IB documents, tests and replies. Give each date its own source; distinguish
  a priority date, housing date and post-Diploma round from the actual deadline.
- Degrees: official name/credential, duration, subject, programme URL, campus and
  delivery mode, one-sentence description, curriculum, programme-specific entry
  and selection, fees/period/citizenship group and relevant deadlines. Include
  careers when the institution publishes them.
- Images: inspect the actual local photograph, identify its subject honestly,
  and retain the source, credit and usage basis. Reuse suitable stored assets.
- Sources: official rule-owner/admissions pages, with the date actually checked.
  Keep relevant gaps and conflicting source guidance visible in the record.

Save each institution and its programmes in `data/schools/<key>.json`. Country
rules, application systems/routes and shared guidance live in
`data/countries/<code>.json`; recognition tables and funding keep their shared
records. [DATA_MODEL.md](DATA_MODEL.md) says which field holds what. A few older
records also have `intakes`; keep those correct, but do not add new ones. Source
links and checked dates stay beside the facts. Git history holds work notes.

## Exercise judgement

Unknown is not zero, rejection, no deadline or no English degree. Never infer a
date, fee, grade conversion or requirement from another institution or intake.
Label historical criteria and unconfirmed intake language explicitly. A source
link must reach the relevant programme or rule, rather than a homepage. Check
recognition and full-degree teaching language; exchange and top-up provision
alone do not establish a first-year option. Write short, concrete student copy.

## Check and finish

Pick work from the top of `npm run worklist`. Run `npm run check` while editing: it
compares your batch with main and names each degree and fact to fix. `npm run check
-- --full` runs the full release gate. The [commands](COMMANDS.md) explain the quick institution check,
scaffold and preview.
Inspect the changed university and programme pages at desktop and phone width.
Record useful facts/gaps in data and a short commit message, without a separate
university report. Finish with one issue branch and PR; merging follows
DECISIONS.md, "Going live".
