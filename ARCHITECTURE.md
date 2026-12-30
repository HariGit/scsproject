# Architecture

## KT modules (milestone 2)

KT modules document real APIs and projects without putting proprietary source in git.

```text
Salesforce org (metadata) or project folder -----> tools/extract-kt.mjs --> <module>.extract.json
                                                          |                        |
                          <module>.content.json ----------+--> evidence check      |
                                    |                                              |
                                    +------------------> src/kt.js (browser) <-----+
```

- **Extractor** (`tools/extract-kt.mjs`): reads only what the module lists: Apex source, stored coverage, dependencies, Apex class access, field definitions, and picklist checks. Authentication stays in the Salesforce CLI, so no credentials reach the app. For a project folder, it copies the listed text files and images, stays inside that folder, and refuses CSV files long enough to hold records. Those can only be summarized as row counts by category.
- **Evidence** (`src/kt-evidence.js`): each reference names a class or file, line range, and text expected there, or a metadata result or row count. A statement confirmed by a person is allowed, but is labeled as unchecked. Both the extractor and the browser run the same check, so drift is reported instead of hidden.
- **Diagrams** (`src/kt-diagrams.js`): one renderer for flowcharts, class diagrams, and data models, and one for sequence diagrams. Both output SVG with no third-party library.
- **Viewer** (`src/kt.js`): renders the tabs, evidence dialog, quiz, and presentation slides. Modules can use the standard API tabs or define their own pages from reusable blocks.

The check proves that cited text exists where stated. It does not prove that the explanation is right, so a person who knows the API should review each module. The Salesforce dependency list also excludes callers outside the org.

## Milestone 1: evidence-first knowledge hub

This milestone is a static, client-side application built with semantic HTML, CSS, and native JavaScript ES modules. It has no build step, package dependencies, backend, or live source connection. The included catalog is illustrative sample data and must not be treated as an analysis of a connected Salesforce org, Azure DevOps project, or portal repository.

### Application areas

- **Overview:** project snapshot, source coverage, recent knowledge, and a compact architecture map.
- **System flow:** keyboard-accessible, selectable SVG component nodes and evidence-backed dependency edges.
- **Source analyzers:** categorized component catalog, responsibility statements, citations, and related dependencies.
- **APIs & integrations:** sample API/event contracts with source evidence.
- **Impact analysis:** breadth-first downstream dependency traversal, showing paths and citations for every mapped relationship.
- **Transfer mode:** a keyboard-navigable presentation with component context and source references.

`src/data.js` is the normalized sample catalog. `src/app.js` renders the views and interactions. `index.html` defines the accessible view structure; `styles.css` contains the responsive visual system.

### Evidence and provenance

Component responsibilities are explanatory summaries, not unsupported source-of-truth claims. Each summary cites one or more sample implementation or metadata references. Each dependency has evidence IDs that resolve to cited component evidence; integration entries also cite their source references. The UI marks all such references as illustrative sample evidence.

When live analysis is introduced, every evidence record should carry at least:

- Source system and stable source identity (org/project/repository)
- Repository commit or metadata snapshot/version
- File or metadata member path and line/range where available
- Captured content hash and retrieval timestamp
- Evidence excerpt and the claim/dependency it supports

Do not infer a dependency solely from naming, proximity, or a model-generated explanation. Only publish a relationship when a deterministic analyzer can link it to source evidence; retain both the supporting evidence and analyzer/version metadata.

### Target read-only connector design

Add a server-side connector service between the browser and source systems. Keep provider credentials out of browser code and static files. The service should expose normalized, read-only snapshots to the UI and a provenance record for every returned source item.

1. **Salesforce Org adapter:** use OAuth with a dedicated least-privilege integration principal and read-only permission sets. Discover metadata using Metadata/Tooling API reads and inspect only authorized Apex, LWC, objects, fields, flows, permissions, and API definitions. Do not expose mutation operations or request write scopes.
2. **Azure DevOps adapter:** use a managed identity or protected token with only the narrowest required project/code/build/work-item read permissions. Retrieve repository files, commit IDs, pull request metadata, pipeline definitions, and permitted work items through HTTP GET requests only.
3. **Portal adapter:** read the configured repository or source artifact store with the same read-only principle. Analyze component imports, routes, API clients, and configuration without executing untrusted project code.

Adapters should implement provider-specific pagination, bounded timeouts, rate-limit handling, retry policy, and explicit errors. Normalize results into components, evidence, API contracts, and dependency edges. The analysis layer should be deterministic and versioned; confidence describes analysis coverage, not proof. Require source evidence for every responsibility claim and every edge before rendering it as verified. Label missing/ambiguous evidence and connector failures instead of silently presenting partial results as complete.

### Security and data handling

- All source access is read-only. Do not implement source-side create/update/delete or deployment operations.
- Keep OAuth secrets/tokens in a server-side secret store; never serialize them to the browser or logs.
- Enforce org/project/repository authorization on every request and avoid cross-tenant cache reuse.
- Treat retrieved source text as untrusted data. Escape it before rendering and never evaluate it as code.
- Apply pagination/size bounds and redact credentials or sensitive values from evidence excerpts.
- Audit connector reads and analysis runs. Provide an explicit source snapshot and timestamp to make results reproducible.

### Next architectural steps

1. Agree on the actual Salesforce org, DevOps organization/project, and portal repository identities and access model.
2. Add a small backend connector API and secret management; keep this static UI as a read-only client.
3. Implement one provider at a time, starting with Salesforce metadata, plus recorded fixtures and contract tests.
4. Replace sample records with normalized source snapshots and validate evidence coverage before showing live confidence metrics.
