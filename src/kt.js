import { escapeHtml, renderBoxDiagram, renderSequence } from "./kt-diagrams.js";
import { resolveRef, verifyModule } from "./kt-evidence.js";

const DATA = "local-data/kt";
const TABS = [
  ["overview", "Overview"],
  ["flow", "Flow"],
  ["sequence", "Sequence (UML)"],
  ["classDiagram", "Classes (UML)"],
  ["dataModel", "Data model"],
  ["contract", "Request & response"],
  ["findings", "Rules & risks"],
  ["impact", "Change impact"],
  ["quiz", "Quiz"]
];

let host;
let root;
let catalog;
let current;
let activeTab = "overview";

const cites = (keys = []) => `<span class="kt-cites">${keys.map((key) => `<button type="button" class="kt-cite" data-cite="${escapeHtml(key)}">${escapeHtml(current.content.refs[key].label)}</button>`).join("")}</span>`;

const table = (headings, rows) => `<div class="kt-table-wrap"><table class="kt-table"><thead><tr>${headings.map((heading) => `<th scope="col">${heading}</th>`).join("")}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const code = (value) => `<code>${escapeHtml(value)}</code>`;

const diagramFrame = (diagram, svg) => `<div class="kt-diagram-head"><h2>${escapeHtml(diagram.title)}</h2><p>${escapeHtml(diagram.intro)}</p></div><div class="kt-diagram">${svg}</div>`;

// Escapes text, then turns `backticks` into code.
const inline = (text) => escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>");

const section = (block, body) => `<section class="kt-section">${block.title ? `<h2>${escapeHtml(block.title)}</h2>` : ""}${block.intro ? `<p>${inline(block.intro)}</p>` : ""}${body}</section>`;

const findingItems = (items) => `<ul class="kt-findings">${items.map((item) => `<li class="${escapeHtml(item.status.toLowerCase())}"><span class="kt-status">${escapeHtml(item.status)}</span><div><strong>${escapeHtml(item.title)}</strong><p>${inline(item.text)}</p>${cites(item.cite)}</div></li>`).join("")}</ul>`;

// Building blocks for modules that define their own pages.
const blocks = {
  facts: (block) => section(block, `<dl class="kt-facts">${block.items.map((fact) => `<div><dt>${escapeHtml(fact.label)}</dt><dd>${inline(fact.value)}${cites(fact.cite)}</dd></div>`).join("")}</dl>`),
  table: (block) => section(block, table([...block.headings.map(escapeHtml), "Evidence"], block.rows.map((row) => [...row.cells.map(inline), cites(row.cite)]))),
  list: (block) => section(block, `<ul class="kt-rules">${block.items.map((item) => `<li><strong>${escapeHtml(item.title)}</strong><p>${inline(item.text)}</p>${cites(item.cite)}</li>`).join("")}</ul>`),
  findings: (block) => section(block, findingItems(block.items)),
  questions: (block) => `<section class="kt-section kt-questions"><h2>${escapeHtml(block.title)}</h2><ul>${block.items.map((item) => `<li>${inline(item)}</li>`).join("")}</ul></section>`,
  diagram: (block, id) => `<div class="kt-block">${diagramFrame(block, renderBoxDiagram(block, id))}</div>`,
  sequence: (block, id) => `<div class="kt-block">${diagramFrame(block, renderSequence(block, id))}</div>`,
  image: (block) => {
    const source = escapeHtml(`${DATA}/${current.content.id}/${block.file}`);
    return section(block, `<a class="kt-image" href="${source}" target="_blank" rel="noopener noreferrer"><img src="${source}" alt="${escapeHtml(block.alt)}" loading="lazy"><span>Open full size</span></a>`);
  },
  quiz: () => views.quiz()
};

const renderBlocks = (items, prefix) => items.map((block, index) => blocks[block.type](block, `${prefix}-${index}`)).join("");
const pageOf = (id) => current.content.pages.find((page) => page.id === id);
const tabs = () => current.content.pages?.map((page) => [page.id, page.label]) ?? TABS;
const tabBody = (id) => (current.content.pages ? renderBlocks(pageOf(id).blocks, id) : views[id]());

const views = {
  facts: () => `<dl class="kt-facts">${current.content.facts.map((fact) => `<div><dt>${escapeHtml(fact.label)}</dt><dd>${fact.code ? code(fact.value) : escapeHtml(fact.value)}${cites(fact.cite)}</dd></div>`).join("")}</dl>`,

  overview: () => {
    const { content, extract } = current;
    return `<section class="kt-section"><h2>At a glance</h2>${views.facts()}</section>
      <section class="kt-section"><h2>Which class does what</h2><ol class="kt-layers">${content.layers.map((layer) => `<li><span class="kt-role">${escapeHtml(layer.role)}</span><strong>${escapeHtml(layer.name)}</strong><p>${escapeHtml(layer.text)}</p>${cites(layer.cite)}</li>`).join("")}</ol></section>
      <section class="kt-section"><h2>Who can call it</h2><p>These profiles and permission sets have access to the Apex class in ${escapeHtml(extract.org)}. This does not show which one the portal uses.</p><ul class="kt-chips">${extract.access.map((entry) => `<li>${escapeHtml(entry.name)} <small>${escapeHtml(entry.type)}</small></li>`).join("")}</ul></section>
      <section class="kt-section kt-questions"><h2>Still to confirm</h2><ul>${content.openQuestions.map((question) => `<li>${escapeHtml(question)}</li>`).join("")}</ul><a href="${escapeHtml(content.wiki)}" target="_blank" rel="noopener noreferrer">Open the wiki page (sign-in needed)</a></section>`;
  },

  flow: (id = "flow") => diagramFrame(current.content.flow, renderBoxDiagram(current.content.flow, id)),
  sequence: (id = "sequence") => diagramFrame(current.content.sequence, renderSequence(current.content.sequence, id)),
  classDiagram: (id = "classes") => diagramFrame(current.content.classDiagram, renderBoxDiagram(current.content.classDiagram, id)),
  dataModel: (id = "data") => diagramFrame(current.content.dataModel, renderBoxDiagram(current.content.dataModel, id)),

  contract: () => {
    const { contract } = current.content;
    return `<section class="kt-section"><h2>Request fields</h2><p>Every field is optional, but the body must be valid JSON.</p>${table(["Field", "Type", "If left out", "Rule", "Evidence"], contract.request.map((field) => [code(field.name), escapeHtml(field.type), escapeHtml(field.default), escapeHtml(field.rule), cites(field.cite)]))}</section>
      <section class="kt-section"><h2>Example</h2><p>Made-up values that show the format. This is not customer data.</p><div class="kt-examples"><div><h3>Request</h3><pre>${escapeHtml(JSON.stringify(contract.sampleRequest, null, 2))}</pre></div><div><h3>Response (200)</h3><pre>${escapeHtml(JSON.stringify(contract.sampleResponse, null, 2))}</pre></div></div></section>
      <section class="kt-section"><h2>Errors</h2>${table(["Status", "Code", "When it happens", "Body", "Evidence"], contract.errors.map((error) => [`<strong>${escapeHtml(error.status)}</strong>`, code(error.code), escapeHtml(error.when), code(error.body), cites(error.cite)]))}</section>`;
  },

  findingList: () => findingItems(current.content.findings),

  findings: () => `<section class="kt-section"><h2>How it behaves</h2><ul class="kt-rules">${current.content.rules.map((rule) => `<li><strong>${escapeHtml(rule.title)}</strong><p>${escapeHtml(rule.text)}</p>${cites(rule.cite)}</li>`).join("")}</ul></section>
    <section class="kt-section"><h2>What to watch for</h2><p><strong>Confirmed</strong> means the code or org shows it. <strong>Possible</strong> means it depends on data volumes or platform limits and has not been tested.</p>${views.findingList()}</section>`,

  impactTable: () => table(["If you change", "It can affect", "What to check", "Evidence"], current.content.impact.map((item) => [`<strong>${escapeHtml(item.change)}</strong>`, escapeHtml(item.affects), escapeHtml(item.check), cites(item.cite)])),

  impact: () => {
    const { content, extract } = current;
    return `<section class="kt-section"><h2>Before you change it</h2>${views.impactTable()}</section>
      <section class="kt-section"><h2>Apex that depends on each class</h2><p>From the Salesforce dependency list. Callers outside Salesforce do not appear here.</p>${table(["Class", "Used by"], Object.entries(extract.usedBy).map(([name, users]) => [code(name), users.length ? users.map((user) => code(user.name)).join("<br>") : "None found"]))}</section>
      <section class="kt-section"><h2>What the tests prove</h2>${table(["Test", "What it proves", "Evidence"], content.tests.map((test) => [code(test.name), escapeHtml(test.proves), cites(test.cite)]))}</section>
      <section class="kt-section"><h2>Recorded test coverage</h2><p>${escapeHtml(content.coverageNote.text)} ${cites(content.coverageNote.cite)}</p>${table(["Class", "Lines covered", "Coverage"], extract.coverage.map((row) => [code(row.name), `${row.covered} of ${row.total}`, `${Math.round((row.covered / row.total) * 100)}%`]))}</section>`;
  },

  quiz: () => `<section class="kt-section"><h2>Check your understanding</h2><ol class="kt-quiz">${current.content.quiz.map((item, index) => `<li><fieldset data-question="${index}"><legend>${escapeHtml(item.question)}</legend>${item.options.map((option, optionIndex) => `<button type="button" class="kt-option" data-option="${optionIndex}">${escapeHtml(option)}</button>`).join("")}<div class="kt-answer" role="status"></div></fieldset></li>`).join("")}</ol></section>`
};

const slideViews = {
  ...views,
  findings: views.findingList,
  impact: views.impactTable,
  flow: () => `<div class="kt-diagram">${renderBoxDiagram(current.content.flow, "slide-flow")}</div>`,
  sequence: () => `<div class="kt-diagram">${renderSequence(current.content.sequence, "slide-sequence")}</div>`,
  classDiagram: () => `<div class="kt-diagram">${renderBoxDiagram(current.content.classDiagram, "slide-classes")}</div>`,
  dataModel: () => `<div class="kt-diagram">${renderBoxDiagram(current.content.dataModel, "slide-data")}</div>`
};

function orgTable(key, data) {
  if (key === "access") return table(["Name", "Type"], data.map((row) => [escapeHtml(row.name), escapeHtml(row.type)]));
  if (key === "coverage") return table(["Class", "Lines covered"], data.map((row) => [code(row.name), `${row.covered} of ${row.total}`]));
  if (key === "usedBy") return table(["Class", "Used by"], Object.entries(data).map(([name, users]) => [code(name), users.map((user) => code(user.name)).join("<br>")]));
  if (key === "fields") return table(["Object", "Field", "Label", "Type"], Object.entries(data).flatMap(([object, fields]) => fields.map((field) => [code(object), code(field.name), escapeHtml(field.label), escapeHtml(field.type)])));
  if (key === "picklistChecks") return table(["Field", "Looking for", "Values checked", "Matches"], data.map((row) => [code(row.field), escapeHtml(row.contains), row.valuesChecked, row.matches.length ? escapeHtml(row.matches.join(", ")) : "None"]));
  return table(["Class", "Result"], Object.entries(data).map(([name, result]) => [code(name), escapeHtml(result)]));
}

function evidenceItem(key) {
  const { content, extract } = current;
  const evidence = resolveRef(content, extract, key);
  if (evidence.error) return `<p class="kt-error">${escapeHtml(evidence.error)}</p>`;
  const heading = `<h3>${escapeHtml(evidence.label)}</h3>`;
  if (evidence.kind === "org") return `${heading}<p>Metadata from ${escapeHtml(extract.org)}</p>${orgTable(evidence.ref.org, evidence.data)}`;
  if (evidence.kind === "count") return `${heading}<p>Row counts from ${code(evidence.data.path)}. No records were copied.</p>${table([escapeHtml(evidence.data.column), "Rows"], Object.entries(evidence.data.values).map(([value, rows]) => [escapeHtml(value), rows.toLocaleString()]))}`;
  if (evidence.kind === "statement") return `${heading}<blockquote class="kt-statement">${escapeHtml(evidence.ref.statement)}</blockquote><p>Confirmed by ${escapeHtml(evidence.ref.by)} on ${escapeHtml(evidence.ref.date)}. This was not checked against a source file.</p>`;
  const [start, end] = evidence.ref.lines;
  return `${heading}<p>${code(evidence.source)} ${start === end ? `line ${start}` : `lines ${start} to ${end}`}</p><pre class="kt-code">${evidence.lines.map((line) => `<span><i>${line.number}</i>${escapeHtml(line.text) || " "}</span>`).join("")}</pre>`;
}

function verificationNote() {
  const { content, extract } = current;
  const all = Object.values(content.refs);
  const statements = all.filter((ref) => ref.statement).length;
  const day = new Date(extract.extractedAt).toLocaleDateString();
  return `✓ ${all.length - statements} evidence references match the files read from ${escapeHtml(extract.source ?? extract.org)} on ${escapeHtml(day)}.${statements ? ` ${statements} more ${statements === 1 ? "is" : "are"} confirmed by a person, not a file.` : ""} Select any diagram box or evidence label to see the source.`;
}

function showEvidence(keys) {
  const { extract } = current;
  const extracted = new Date(extract.extractedAt).toLocaleString();
  const items = keys.map((key) => `<section>${evidenceItem(key)}</section>`).join("");
  const dialog = document.querySelector("#kt-evidence");
  dialog.querySelector(".kt-dialog-body").innerHTML = `${items}<p class="kt-dialog-foot">Read from ${escapeHtml(extract.source ?? extract.org)} on ${escapeHtml(extracted)}. The source may have changed since.</p>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector(".kt-dialog-body").scrollTop = 0;
}

function bindEvidence(container) {
  const open = (target) => showEvidence(target.dataset.cite.split(","));
  container.addEventListener("click", (event) => {
    const target = event.target.closest("[data-cite]");
    if (target) open(target);
  });
  container.addEventListener("keydown", (event) => {
    const target = event.target.closest("g[data-cite]");
    if (target && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      open(target);
    }
  });
}

function answerQuestion(button) {
  const fieldset = button.closest("fieldset");
  const item = current.content.quiz[Number(fieldset.dataset.question)];
  const chosen = Number(button.dataset.option);
  fieldset.querySelectorAll(".kt-option").forEach((option) => {
    const index = Number(option.dataset.option);
    option.classList.toggle("correct", index === item.answer);
    option.classList.toggle("wrong", index === chosen && chosen !== item.answer);
  });
  fieldset.querySelector(".kt-answer").innerHTML = `<strong>${chosen === item.answer ? "Correct." : "Not quite."}</strong> ${escapeHtml(item.why)} ${cites(item.cite)}`;
}

function selectTab(tab, focus = false) {
  activeTab = tab;
  root.querySelectorAll("[data-kt-tab]").forEach((button) => {
    const selected = button.dataset.ktTab === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    if (selected && focus) button.focus();
    if (selected) root.querySelector("#kt-panel").setAttribute("aria-labelledby", button.id);
  });
  root.querySelector("#kt-panel").innerHTML = tabBody(tab);
}

function renderModule() {
  const { content, problems } = current;
  root.innerHTML = `
    <div class="page-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span>${escapeHtml((content.group ?? catalog.title).toUpperCase())}</div><h1>${escapeHtml(content.title)}</h1><p class="kt-lead">${escapeHtml(content.summary)}</p></div><button class="button button-primary" type="button" id="kt-present"><span>▷</span> Present this module</button></div>
    <div class="kt-modules">${catalog.modules.map((module) => `<button type="button" class="kt-module" data-kt-module="${escapeHtml(module.id)}"${module.ready ? "" : " disabled"}${module.id === content.id ? ' aria-current="true"' : ""}><strong>${escapeHtml(module.title)}</strong><small>${escapeHtml(module.endpoint)}</small><span>${module.ready ? "Ready" : "Not built yet"}</span></button>`).join("")}</div>
    ${problems.length ? `<div class="kt-warning" role="alert"><strong>Some evidence no longer matches the code.</strong><ul>${problems.map((problem) => `<li>${escapeHtml(problem)}</li>`).join("")}</ul></div>` : `<p class="kt-verified">${verificationNote()}</p>`}
    <div class="kt-tabs" role="tablist" aria-label="Module sections">${tabs().map(([id, label]) => `<button type="button" role="tab" id="kt-tab-${id}" data-kt-tab="${id}" aria-controls="kt-panel">${label}</button>`).join("")}</div>
    <div id="kt-panel" role="tabpanel" tabindex="0"></div>`;
  selectTab(activeTab);
}

function present() {
  host.startPresentation(0, current.content.slides.map((slide, index) => ({
    ...slide,
    render: slide.page
      ? () => renderBlocks(slide.blocks.map((position) => pageOf(slide.page).blocks[position]), `slide-${index}`)
      : slideViews[slide.view]
  })));
}

async function readJson(name) {
  const response = await fetch(`${DATA}/${name}.json`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${name}.json returned ${response.status}`);
  return response.json();
}

async function loadModule(id) {
  const [content, extract] = await Promise.all([readJson(`${id}.content`), readJson(`${id}.extract`)]);
  current = { content, extract, problems: verifyModule(content, extract) };
  activeTab = tabs()[0][0];
  root.dataset.env = extract.org ? `REAL METADATA · ${extract.org.toUpperCase()}` : "REAL PROJECT FILES";
  renderModule();
  host.refreshEnvironment();
}

export async function initKt(callbacks) {
  host = callbacks;
  root = document.querySelector("#view-kt");
  const dialog = document.querySelector("#kt-evidence");
  dialog.querySelector(".kt-dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    // Keep this Escape from also ending a presentation behind the dialog.
    event.stopPropagation();
    event.preventDefault();
    dialog.close();
  });
  bindEvidence(root);
  bindEvidence(document.querySelector("#presentation-body"));

  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.id === "kt-present") present();
    if (button.dataset.ktTab) selectTab(button.dataset.ktTab);
    if (button.dataset.ktModule) loadModule(button.dataset.ktModule).catch((error) => host.showToast(`Could not load the module: ${error.message}`));
    if (button.dataset.option) answerQuestion(button);
  });
  root.addEventListener("keydown", (event) => {
    if (!event.target.dataset?.ktTab || !["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    const available = tabs();
    const index = available.findIndex(([id]) => id === activeTab);
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + available.length) % available.length;
    selectTab(available[next][0], true);
  });

  try {
    catalog = await readJson("index");
    await loadModule(catalog.modules.find((module) => module.ready).id);
  } catch (error) {
    root.innerHTML = `<div class="page-heading"><div><h1>Knowledge transfer</h1></div></div><div class="card kt-empty"><h2>No KT content on this computer</h2><p>Module content comes from real project sources, so it is kept out of git. See "KT modules" in README.md to add or refresh it.</p><p><small>${escapeHtml(error.message)}</small></p></div>`;
  }
  host.refreshEnvironment();
}
