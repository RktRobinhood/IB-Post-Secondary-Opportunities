# Working in this repository

Read [docs/DECISIONS.md](docs/DECISIONS.md) first, whatever the task. It holds the
owner's current decisions and work order, and it overrides GitHub issue #83 and
every other document where they differ. **New universities are paused.** Then read
[docs/WORKER_CARD.md](docs/WORKER_CARD.md) before university data work.

Read only files needed for the named task. Do not open `docs/research/`, queue
files or `docs/CHANGELOG.md` unless the task names them. `CONTEXT.md` is an
optional glossary; long specifications are optional background. Record student
facts and source links in data, with a checked date; Git history holds work notes.

Use `npm run check` while editing and `npm run check -- --full` before release.
The [six commands](docs/COMMANDS.md) explain scaffolding, preview, the quick
institution check and annual source refresh. CI always runs the full gate.
Work one issue per branch/PR. Review and merging follow DECISIONS.md, "Going live".
