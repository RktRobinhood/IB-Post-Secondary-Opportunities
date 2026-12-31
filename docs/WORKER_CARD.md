# University worker card

Read [DECISIONS.md](DECISIONS.md) first: it sets the work order, what a finished
degree contains and which universities belong, and it wins over this card. **New
universities are paused.** Save completed records as you go; work in country batches.

## The job in front of you

Do these in order. `npm run worklist` writes the exact list for 2 to 4.

1. **Check the last round first.** On 31 December 204 degrees gained a second closing
   date, for students from outside the EU (#781, #782, #783). Open the university's
   own page and compare it with `dates` in the record:
   - `ch-usi` (30 April) and `at-aau` (30 June). Nobody has read these two on the
     university's own page, because it blocks automated reading.
   - `nl-tilburg` (1 April, and 1 May for Liberal Arts and Sciences). These come from
     Study in NL, not from Tilburg.
   - Twenty more degrees, each at a different university. Search `data/schools/` for
     `"who": "non-eu"` with a `short`.

   Correct what is wrong. In the PR, list each page as matched, corrected or could
   not open. When this is done, delete this step in the same PR.
2. **Look once more (#402).** These facts were marked as not found, but nobody opened
   the page. Record the fact. If the page really does not say, put today's date in `gaps`.
3. **A nearly empty university (#403).** Confirm the four conditions on its own site,
   then finish one degree. If it does not fit, remove it and record why in
   `data/research-queue.json`.
4. **Easier to read.** Whenever you open a university for another reason, also clear
   what this part of the list says about it.

## What was missed last time

- **Record every group's closing date.** A page often has one date for EU students and
  an earlier one for students from outside the EU, or for anyone who needs a visa.
  Record both. The earlier one needs a `short` name or no student sees it:
  [example](DATA_MODEL.md#a-closing-date-for-some-students).
- **Open the degree's own page before using a university-wide date.** Tilburg's general
  date was 1 April, but Liberal Arts and Sciences had 1 May. Name the degrees in
  `programmes` when a date is not for all of them.
- **Look for a step that comes before the deadline:** registration, a portfolio, a test.
  Rotterdam's art school needs a Studielink registration by 10 January, and the record
  left it out. If missing the step means no place, it is a closing date.
- **Read the footnotes.** Hanze has an earlier date for seven nationalities. Write an
  exception like that as one note that starts with its date.
- **Replace last year's wording** once the page shows the new intake.
- **Never write "not published".** Say what to do:

  | Instead of | Write |
  |---|---|
  | No IB points cut-off is published. | Ask which IB score it expects. |
  | 2026 criteria; 2027 not yet published. | From 2026. Ask about 2027. |
  | The 2027 window is not published. | In 2026 it closed on 14 August. Ask for the 2027 date. |

- **Add a note only if it changes what a student does.** Before adding one, check that
  the fact is not already on a tile, in `dates` or on the university. About six notes on
  a degree is plenty. At six, merge or remove one before you add another.
- **Say what you did not check.** A search result or a listing site is not the
  university's page. If a page will not open, say so in the PR and leave the fact as it was.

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

Take one university at a time and finish it before the next. Run `npm run check` while editing: it
compares your batch with main and names each degree and fact to fix. `npm run check
-- --full` runs the full release gate. The [commands](COMMANDS.md) explain the quick institution check,
scaffold and preview.
Inspect the changed university and programme pages at desktop and phone width.
Record useful facts/gaps in data and a short commit message, without a separate
university report. Finish with one issue branch and PR; merging follows
DECISIONS.md, "Going live".
