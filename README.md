# Atlas Knowledge Hub

An evidence-first architecture and knowledge-transfer application for Salesforce delivery teams. It is a static HTML/CSS/JavaScript application. **API KT modules** document real Apex REST APIs from metadata you extract locally. **Every other page uses illustrative sample data.**

## Run locally

Serve the repository root over HTTP so the browser can load native JavaScript modules:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000>. Keep `--bind 127.0.0.1`: without it, anyone on your network could read the extracted source in `local-data/`. After an update, press Ctrl+F5 to clear cached scripts. No npm install, build, external fonts, or third-party runtime dependencies are required.

## API KT modules

Each module explains one API: an overview, request flow, UML sequence and class diagrams, data model, request and response, rules and risks, change impact, a quiz, and a presentation. Diagram boxes and claims open the source lines that support them.

**Real module content is never committed.** It lives in `local-data/`, which git ignores:

| File | Purpose |
|---|---|
| `local-data/kt/index.json` | List of modules |
| `local-data/kt/<module-id>.content.json` | The written explanation, diagrams, and evidence references |
| `local-data/kt/<module-id>.extract.json` | Source and metadata read from the org (generated) |

To read the latest metadata and check that every evidence reference still matches (requires Node.js and an authorized Salesforce CLI org):

```powershell
node tools/extract-kt.mjs <module-id>
```

The command fails and lists the affected references if the code has changed. Add `--verify-only` to check without contacting Salesforce. It only runs `sf data query` against metadata, never business records.

Run the evidence checker's tests with `node --test tests/kt-evidence.test.mjs`.

## Sample pages

- Overview dashboard and clickable system-flow diagrams
- Salesforce metadata, Azure DevOps, and portal sample analyzers
- Component responsibility summaries with explicit source citations
- API and integration catalog with example contracts
- Downstream impact analysis over evidence-linked dependencies
- Keyboard-operable knowledge-transfer presentation (arrow keys / Escape)
- Responsive layout and search by component name, type, or responsibility

All component counts and references on these pages are illustrative. They do not represent a real org, repository, or deployed portal.

## Read-only connectors

The app has no live server-side connectors. KT modules use the local extraction command above. The intended server-side, least-privilege connector design and evidence/provenance contract are documented in [ARCHITECTURE.md](./ARCHITECTURE.md). Credentials must remain server-side, and provider operations must remain read-only.

## Project docs

- [Architecture and connector design](./ARCHITECTURE.md)
- [Milestone progress and next steps](./PROGRESS.md)
