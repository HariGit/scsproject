# Atlas Knowledge Hub

An evidence-first architecture and knowledge-transfer application for Salesforce delivery teams. **Milestone 1 is a static HTML/CSS/JavaScript prototype with illustrative sample data**; it is not connected to a live Salesforce org, Azure DevOps project, or portal repository.

## Run locally

Serve the repository root over HTTP so the browser can load native JavaScript modules:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>. Alternatively, use VS Code Live Server. No npm install, build, external fonts, or third-party runtime dependencies are required.

## What works in this milestone

- Overview dashboard and clickable system-flow diagrams
- Salesforce metadata, Azure DevOps, and portal sample analyzers
- Component responsibility summaries with explicit source citations
- API and integration catalog with example contracts
- Downstream impact analysis over evidence-linked dependencies
- Keyboard-operable knowledge-transfer presentation (arrow keys / Escape)
- Responsive layout and search by component name, type, or responsibility

All component counts and sample references in the prototype are illustrative. They do not represent a real org, repository, or deployed portal.

## Read-only connectors

Live connectors are not configured or implemented in this milestone. The intended server-side, least-privilege connector design and evidence/provenance contract are documented in [ARCHITECTURE.md](./ARCHITECTURE.md). Credentials must remain server-side, and provider operations must remain read-only.

## Project docs

- [Architecture and connector design](./ARCHITECTURE.md)
- [Milestone progress and next steps](./PROGRESS.md)
