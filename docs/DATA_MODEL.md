# Where each fact is stored

[DECISIONS.md](DECISIONS.md) says what to record. This page says where. The files in
`schemas/` are exact, and `npm run check` enforces them.

## A degree

Degrees are in `programmes` in `data/schools/<key>.json`.

| Fact | Field | Rule |
|---|---|---|
| Hook | `hook` | One sentence, up to 25 words |
| What you'd study | `study` | Up to 60 words, nothing about getting in |
| What the IB needs to look like | `ibNeeds` | Points, subjects, levels and grades |
| How places are decided | `selection` | Up to four words from the list, most important first |
| Length and start | `years`, `start` | Start as the page gives it: "September 2027" |
| Closing date | `closing` | The last day to apply, nothing else |
| Yearly fee | `fees` | One entry for each group that pays a different amount |
| Official page | `url` | The degree's own page |
| Careers (extra) | `careers` | What the university says about its own graduates |
| Kind of degree | `kind` | From the fixed list; the official title goes in `credential` |
| Subject area | `field` | From the list in the school schema |
| Where you apply | `applyThrough` | From the fixed list |
| More detail | `more` | Notes of up to 30 words, each with a `topic` |
| Looked, not found | `gaps` | The fact and the date: `{ "fees": "2026-12-24" }` |

An invented example:

```json
{
  "name": "Marine Biology",
  "credential": "BSc (Hons)",
  "kind": "Bachelor's",
  "field": "natural-sciences",
  "years": 3,
  "start": "September 2027",
  "url": "https://example.edu/marine-biology",
  "hook": "Find out how life in the sea works, from plankton to whales.",
  "study": "You start with cell biology, ecology and chemistry. Later you choose modules such as coral reefs and fisheries, and spend two weeks at a field station.",
  "ibNeeds": {
    "points": 32,
    "subjects": [{ "subject": "biology", "level": "HL", "grade": 5 }],
    "choices": [{ "pick": 1, "from": [{ "subject": "chemistry", "level": "SL" }, { "subject": "physics", "level": "SL" }] }],
    "complete": true
  },
  "selection": ["grades", "interview"],
  "closing": { "date": "2027-01-13" },
  "fees": [{ "amount": 24000, "currency": "GBP", "period": "year", "year": "2027/28", "group": "all" }],
  "more": [{ "topic": "documents", "heading": "Your reference", "text": "One teacher writes it. Ask them before the autumn break." }],
  "gaps": { "careers": "2026-12-24" }
}
```

- **`complete` is true only when the fields hold everything the university asks of an
  IB Diploma.** Otherwise "My grades" shows yellow, which is honest.
- What admitted students usually had goes in `guide`, and last year's cut-off in
  `cutoff`. Neither is a requirement.
- Subject names are the ids in `data/ib-subjects.json`.
- Scholarship, housing and document dates go in the university's `dates`, with their
  own `kind`. Never in `closing`.
- An earlier closing date only for applicants from outside the EU/EEA goes there too:
  see the next section.

## A closing date for some students

`closing` holds the date for a student with an EU passport. When students from outside
the EU, or students who need a visa, must apply earlier, that date goes in `dates` on
the university. An invented example, with a general date and one degree that differs:

```json
"dates": [
  {
    "label": "Applications close for non-EU/EEA applicants",
    "short": "Not an EU/EEA citizen",
    "date": "2027-04-01",
    "kind": "closes",
    "who": "non-eu",
    "url": "https://example.edu/apply/deadlines"
  },
  {
    "label": "Marine Biology: applications close for applicants who need a visa",
    "short": "Need a visa",
    "date": "2027-02-15",
    "kind": "closes",
    "who": "non-eu",
    "programmes": ["marine-biology"],
    "url": "https://example.edu/marine-biology/apply"
  }
]
```

The Marine Biology page then says "Need a visa: apply by 15 February 2027" under its
main date. Every other degree says "Not an EU/EEA citizen: apply by 1 April 2027".

- **`short` says who the date is for,** in the university's own terms and up to 40
  characters. Without it no page shows the date, and `npm run check` fails.
- **`programmes` lists degree addresses,** the last part of `/universities/<key>/<degree>/`.
  Leave it out only when the date is for every degree.
- A date that names the degree wins over the general one.
- It shows only when it is earlier than the main date, or when there is no main date.

## A fact shared by many degrees

Put it in `forDegrees` on the university, or on the country, with its source:
`{ "fees": { "value": [...], "sources": [...] } }`. Every degree below uses it unless it
has its own. A university note that is only for some degrees names them in `only`.

## A country

In `data/countries/<code>.json`:

- `regions`: one to five. Together they hold every listed university once.
- `learn`: up to three points, each with `title`, `text` and `from`.
- `apply`: one point, with `title`, `text`, `from` and, if it helps, `choices` (how many
  courses one application holds).
- `from` names the field in the same record that holds the full fact and its source.

## One shape for every dated thing

`src/lib/calendar.mjs` is the only place that reads a date. It normalises both
shapes we hold — a country profile's `application.deadlines[]` and an
Application Route's `rounds[]` and `milestones[]` — into one dated event, so a
page never knows or cares which it is looking at.

Five rules the model enforces, and one it refuses:

| | |
|---|---|
| A date is a date | ISO, or absent. `Date.parse` will read "15 January 2027" and also "Mid-January 2027", and a model that accepts the second is not a model |
| An absence says why | `not-published` (we looked, it was not there) and `no-central-deadline` (there is no such date) are opposite findings and must never render alike |
| A period has two ends | `date` and `endDate` |
| A time of day is as published | 12:00 and 23:59 are different promises; neither is silently converted |
| Several events are several events | One entry per thing that happens |

It refuses to lose a date it cannot parse. An unmigrated string comes through as
`legacyDate` and is rendered as written — visibly neither a real date nor a
declared absence.

`consequence` carries what missing the date costs. This is not a nicety: UCAS
publishes an *equal consideration* date, not a deadline, and rendering the two
identically frightens students off applying at all in one direction and costs
them a place in the other.

## A route the reader cannot take says so in a field

`readerAccess` — `{ state, reason, evidence }` — records whether this site's
reader, an IB Diploma candidate in Denmark on an EU passport, can take a route
or act on a date at all (#35). It is defined once in
`schemas/common.schema.json` and allowed on an Application Route, on each of its
`rounds[]` and `milestones[]`, and on a country profile's
`application.deadlines[]` entry. A round or milestone inherits its route's
value unless it declares its own.

| state | meaning | renders as |
|---|---|---|
| `closed` | the reader cannot take this | one muted line, "Not open to you" first, then the reason; no date to act on |
| `conditional` | only under the condition the reason names | the ordinary entry, with "Only if: reason" before everything else |
| `open` | an explicit finding, for a route beside a closed one | the ordinary entry |

A closed entry is **shown, not hidden**: a student who has heard of the route
elsewhere needs telling it is closed. But it is never actionable. A closed
route collapses to a single line (its rounds and milestones are not the
reader's to act on, and a profile entry pointing at it is absorbed); it carries
no `data-date`, so nothing marks it "next"; it has no consequence badge; and it
sorts after every actionable entry. `isActionable` in `src/lib/calendar.mjs` is
the one test every consumer asks, and `scripts/test-calendar.mjs` fails if a
closed entry renders with a date, a badge or a countdown.

It is not `applicantGroup`. That field names a fee-and-rule group and says who
a date is *for*; `readerAccess` says the reader is *excluded*, and why. The
reason is one sentence (at most 240 characters) and must cite evidence, because
telling a student a route is closed is as consequential as giving them a date.
