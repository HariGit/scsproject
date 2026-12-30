# Progress

## Milestone 2 — KT modules

**Status: viewer, one API module, and one data migration module complete; two API modules remaining**

- Added a KT viewer with flow, UML sequence, UML class, and data model diagrams
- Added read-only metadata extraction and an evidence check that detects code changes
- Added a per-module quiz and presentation
- Built the first of three API modules from real org metadata
- Added support for modules built from project files, and built a data migration module with it
- Module content stays in `local-data/` and is not committed

### Next

1. Review both modules with someone who knows the work, and add the missing business context and final production numbers
2. Build the second API module, then confirm which endpoint the third should cover
3. Choose a private, approved repository for sharing module content

## Milestone 1 — Interactive sample knowledge hub

**Status: implemented; syntax, evidence-integrity, and browser smoke checks passed**

### Delivered

- Native HTML, CSS, and JavaScript application shell (no React/TypeScript or package dependencies)
- Responsive overview dashboard and interactive SVG system map
- Sample component analyzers for Salesforce metadata, Azure DevOps, and portal source
- Evidence-backed responsibility statements and dependency records
- Sample API/integration contracts with citations
- Downstream impact analysis that retains cited dependency paths
- Knowledge-transfer presentation with keyboard navigation
- Architecture, connector, security, and local-run documentation

### Deliberate limitations

- The user-referenced master prompt was not present in the workspace or conversation attachment context.
- The workspace was empty, so this implementation starts a new prototype rather than extending existing application code.
- Source data is illustrative. No credentials, org endpoints, repositories, or live connectors were supplied; no external source was accessed.
- Live server-side read-only adapters, authentication, persistence, and automated test infrastructure are not part of this first milestone.

### Next

1. Review this module against the master prompt and confirm the first live source scope.
2. Agree on Salesforce org, Azure DevOps project, portal repository, identity, and least-privilege read permissions.
3. Add connector service/backend and provider-specific contract tests before enabling live data.
4. Add automated browser and evidence-validation tests when the live-data schema is agreed.
