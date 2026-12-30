import { components, dependencies, getComponent, getEvidence, integrations, presentationSlides, recentKnowledge, sources } from "./data.js";
import { initKt } from "./kt.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let selectedComponentId = "storefront";
let selectedAnalyzerId = "storefront";
let currentSlide = 0;
let activeDeck = presentationSlides;
let toastTimer;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function sourceLabel(type) {
  return sources.find((source) => source.type === type)?.short ?? type;
}

function evidenceMarkup(ids) {
  return ids.map((id) => {
    const evidence = getEvidence(id);
    if (!evidence) return "";
    return `<article class="evidence-item"><div class="evidence-source-mark ${escapeHtml(evidence.source)}">${escapeHtml(sourceLabel(evidence.source).slice(0, 1))}</div><div class="evidence-copy"><strong>${escapeHtml(evidence.label)}</strong><div class="evidence-path">${escapeHtml(evidence.path)} <span>${escapeHtml(evidence.lines)}</span></div><p>“${escapeHtml(evidence.excerpt)}”</p><span class="evidence-source-name">${escapeHtml(sourceLabel(evidence.source))} · illustrative sample evidence</span></div></article>`;
  }).join("");
}

function renderDiagram(svg, compact = false) {
  const width = compact ? 820 : 1020;
  const height = compact ? 285 : 340;
  const nodeW = compact ? 142 : 164;
  const nodeH = compact ? 62 : 70;
  const positions = compact
    ? {
        storefront: [20, 42], experience: [205, 42], "order-api": [397, 42], "order-service": [590, 42],
        "order-object": [590, 170], inventory: [397, 170], erp: [205, 170], "erp-system": [20, 170]
      }
    : {
        storefront: [25, 60], experience: [245, 60], "order-api": [465, 60], "order-service": [685, 60],
        "order-object": [685, 208], inventory: [465, 208], erp: [245, 208], "erp-system": [25, 208]
      };
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.innerHTML = `<defs><marker id="${compact ? "arrow-small" : "arrow-large"}" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#a8afbd"></path></marker></defs>`;
  dependencies.forEach((dependency) => {
    const from = positions[dependency.from];
    const to = positions[dependency.to];
    const fromX = from[0] + nodeW / 2;
    const fromY = from[1] + nodeH / 2;
    const toX = to[0] + nodeW / 2;
    const toY = to[1] + nodeH / 2;
    const sameRow = Math.abs(fromY - toY) < 10;
    const middleX = (fromX + toX) / 2;
    const middleY = (fromY + toY) / 2;
    const path = sameRow
      ? `M ${fromX + nodeW / 2 - 3} ${fromY} L ${toX - nodeW / 2 + 3} ${toY}`
      : `M ${fromX} ${fromY + (toY > fromY ? nodeH / 2 : -nodeH / 2)} Q ${fromX} ${middleY} ${middleX} ${middleY} T ${toX} ${toY - nodeH / 2 + 3}`;
    svg.insertAdjacentHTML("beforeend", `<g class="diagram-edge" data-from="${dependency.from}" data-to="${dependency.to}" tabindex="0" role="button" aria-label="${escapeHtml(getComponent(dependency.from).name)} ${escapeHtml(dependency.label)} ${escapeHtml(getComponent(dependency.to).name)}; evidence supported"><path class="edge-line" d="${path}" marker-end="url(#${compact ? "arrow-small" : "arrow-large"})"></path><rect class="edge-label-bg" x="${middleX - (compact ? 37 : 42)}" y="${middleY - 10}" width="${compact ? 74 : 84}" height="18" rx="5"></rect><text class="edge-label" x="${middleX}" y="${middleY + 3}">${escapeHtml(dependency.label)}</text></g>`);
  });
  components.forEach((component) => {
    const [x, y] = positions[component.id];
    const source = sources.find((entry) => entry.type === component.source);
    const active = selectedComponentId === component.id;
    svg.insertAdjacentHTML("beforeend", `<g class="diagram-node ${escapeHtml(component.source)}${active ? " selected" : ""}" data-component="${component.id}" tabindex="0" role="button" aria-label="${escapeHtml(component.name)}, ${escapeHtml(component.kind)}"><rect class="node-bg" x="${x}" y="${y}" width="${nodeW}" height="${nodeH}" rx="10"></rect><rect class="node-accent" x="${x}" y="${y}" width="4" height="${nodeH}" rx="2"></rect><text class="node-icon" x="${x + 16}" y="${y + 25}">${escapeHtml(component.icon)}</text><text class="node-name" x="${x + 39}" y="${y + 26}">${escapeHtml(component.name.length > 18 ? `${component.name.slice(0, 17)}…` : component.name)}</text><text class="node-type" x="${x + 39}" y="${y + 44}">${escapeHtml(component.kind)}</text><circle class="node-evidence-dot" cx="${x + nodeW - 13}" cy="${y + 14}" r="4"></circle><title>${escapeHtml(component.name)} · ${escapeHtml(source?.short ?? component.source)} · ${component.evidence.length} evidence references</title></g>`);
  });
  $$("[data-component]", svg).forEach((node) => {
    node.addEventListener("click", () => selectComponent(node.dataset.component));
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectComponent(node.dataset.component);
      }
    });
  });
  $$("[data-from]", svg).forEach((edge) => {
    const inspect = () => showToast(`Verified link: ${getComponent(edge.dataset.from).name} → ${getComponent(edge.dataset.to).name}. See cited evidence in component details.`);
    edge.addEventListener("click", inspect);
    edge.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inspect();
      }
    });
  });
}

function componentRelations(id) {
  return dependencies.filter((dependency) => dependency.from === id || dependency.to === id);
}

function renderFlowDetail(id) {
  const component = getComponent(id);
  if (!component) return;
  const relations = componentRelations(id);
  $("#flow-detail").innerHTML = `<div class="detail-heading"><div><div class="section-kicker">COMPONENT RESPONSIBILITY</div><h2>${escapeHtml(component.name)}</h2><p>${escapeHtml(component.description)}</p></div><span class="confidence-tag">${Math.round(component.confidence * 100)}% confidence</span></div><div class="detail-responsibility"><span class="responsibility-icon">◈</span><div><strong>${escapeHtml(component.responsibility)}</strong><span>Owner: ${escapeHtml(component.owner)} · ${escapeHtml(sourceLabel(component.source))}</span></div></div><div class="detail-columns"><div><div class="subsection-heading">CONNECTED DEPENDENCIES <span>${relations.length}</span></div>${relations.length ? `<div class="relation-list">${relations.map((relation) => { const otherId = relation.from === id ? relation.to : relation.from; const other = getComponent(otherId); return `<button type="button" class="relation-row" data-select-component="${otherId}"><span class="relation-direction">${relation.from === id ? "OUT" : "IN"}</span><strong>${escapeHtml(other.name)}</strong><span>${escapeHtml(relation.label)}</span><span class="tiny-check">✓</span></button>`; }).join("")}</div>` : `<p class="empty-state">No mapped dependencies.</p>`}</div><div><div class="subsection-heading">SOURCE EVIDENCE <span>${component.evidence.length}</span></div><div class="evidence-list">${evidenceMarkup(component.evidence.map((evidence) => evidence.id))}</div></div></div>`;
  $$("[data-select-component]", $("#flow-detail")).forEach((button) => button.addEventListener("click", () => selectComponent(button.dataset.selectComponent)));
}

function selectComponent(id) {
  if (!getComponent(id)) return;
  selectedComponentId = id;
  renderDiagram($("#flow-diagram"));
  renderDiagram($("#overview-diagram"), true);
  renderFlowDetail(id);
  if ($("#impact-select")) {
    $("#impact-select").value = id;
    renderImpact(id);
  }
}

function renderRecent() {
  $("#recent-list").innerHTML = recentKnowledge.map((item) => {
    const component = components.find((entry) => entry.name === item.component);
    return `<button class="recent-row" type="button" data-select-component="${component.id}" data-navigate="flow"><span class="recent-icon ${component.source}">${escapeHtml(component.icon)}</span><span class="recent-copy"><strong>${escapeHtml(item.component)}</strong><small>${escapeHtml(item.detail)}</small></span><span class="recent-time">${escapeHtml(item.time)}</span></button>`;
  }).join("");
}

function renderMetrics() {
  const confidence = Math.round(components.reduce((total, component) => total + component.confidence, 0) / components.length * 100);
  $("#stat-components").textContent = String(components.length);
  $("#stat-dependencies").textContent = String(dependencies.length);
  $("#stat-integrations").textContent = String(integrations.length);
  $("#stat-confidence").textContent = String(confidence);
  $("#confidence-track").style.width = `${confidence}%`;
}

function renderSourceSummary() {
  $("#source-summary").innerHTML = sources.map((source) => `<article class="source-summary-card"><span class="source-mark ${source.type}">${escapeHtml(source.mark)}</span><span class="source-summary-copy"><strong>${escapeHtml(source.name)}</strong><small>${source.items} illustrative components · evidence references</small></span><span class="source-coverage">${escapeHtml(source.status)}<i></i></span></article>`).join("");
}

function renderComponentList(filter = "all") {
  const filtered = components.filter((component) => filter === "all" || component.source === filter);
  $("#component-list").innerHTML = filtered.map((component) => `<button class="component-row${component.id === selectedAnalyzerId ? " active" : ""}" data-analyzer-component="${component.id}" type="button"><span class="component-avatar ${component.source}">${escapeHtml(component.icon)}</span><span class="component-row-copy"><strong>${escapeHtml(component.name)}</strong><small>${escapeHtml(component.kind)} · ${escapeHtml(sourceLabel(component.source))}</small></span><span class="row-evidence-count">${component.evidence.length} <small>refs</small></span></button>`).join("");
  $$("[data-analyzer-component]").forEach((button) => button.addEventListener("click", () => {
    selectedAnalyzerId = button.dataset.analyzerComponent;
    renderComponentList(filter);
    renderAnalyzerDetail(selectedAnalyzerId);
  }));
}

function renderAnalyzerDetail(id) {
  const component = getComponent(id);
  const evidenceIds = component.evidence.map((evidence) => evidence.id);
  const connections = componentRelations(id);
  $("#analyzer-detail").innerHTML = `<div class="analyzer-detail-top"><span class="source-mark ${component.source}">${escapeHtml(component.icon)}</span><span class="sample-label">Illustrative source analysis</span></div><div class="section-kicker">${escapeHtml(sourceLabel(component.source).toUpperCase())} · ${escapeHtml(component.kind.toUpperCase())}</div><h2>${escapeHtml(component.name)}</h2><p class="analyzer-description">${escapeHtml(component.description)}</p><div class="analyzer-responsibility"><span class="tiny-check">✓</span><div><strong>Identified responsibility</strong><p>${escapeHtml(component.responsibility)}</p><small>Derived from ${component.evidence.length} cited reference(s) · ${Math.round(component.confidence * 100)}% illustrative confidence</small></div></div><div class="analyzer-section-title">Evidence <span>${component.evidence.length}</span></div><div class="evidence-list">${evidenceMarkup(evidenceIds)}</div><div class="analyzer-section-title connection-title">Dependencies <span>${connections.length}</span></div><div class="compact-relations">${connections.map((relation) => { const otherId = relation.from === id ? relation.to : relation.from; return `<button data-impact-component="${otherId}" type="button">${escapeHtml(getComponent(otherId).name)}<span>${escapeHtml(relation.label)} · ${relation.evidence.length} citations</span></button>`; }).join("")}</div><button class="button button-secondary full-width" data-open-impact="${id}" type="button">Analyze component impact <span>→</span></button>`;
  $$("[data-impact-component]", $("#analyzer-detail")).forEach((button) => button.addEventListener("click", () => { const target = button.dataset.impactComponent; navigate("impact"); $("#impact-select").value = target; renderImpact(target); }));
  $("[data-open-impact]", $("#analyzer-detail")).addEventListener("click", () => { navigate("impact"); $("#impact-select").value = id; renderImpact(id); });
}

function renderIntegrations() {
  $("#integration-list").innerHTML = integrations.map((integration) => `<article class="card integration-card" id="integration-${integration.id}" data-integration="${integration.id}"><div class="integration-card-head"><span class="integration-icon">${integration.method === "EVENT" ? "⇢" : "⌁"}</span><span class="integration-status">${escapeHtml(integration.status)}</span></div><h2>${escapeHtml(integration.name)}</h2><p>${escapeHtml(integration.description)}</p><div class="endpoint"><span class="method-badge ${integration.method.toLowerCase()}">${escapeHtml(integration.method)}</span><code>${escapeHtml(integration.endpoint)}</code></div><div class="contract-grid"><div><span>REQUEST</span><code>${escapeHtml(integration.request)}</code></div><div><span>RESPONSE</span><code>${escapeHtml(integration.response)}</code></div></div><div class="integration-route"><span>${escapeHtml(integration.owner)}</span><span>→</span><strong>${escapeHtml(integration.target)}</strong></div><div class="integration-evidence"><span class="tiny-check">✓</span><strong>${integration.evidence.length} supporting source references</strong></div><div class="evidence-list">${evidenceMarkup(integration.evidence)}</div></article>`).join("");
}

function downstreamImpact(id) {
  const found = new Map();
  const visit = (current, depth, path) => {
    dependencies.filter((dependency) => dependency.from === current).forEach((dependency) => {
      const nextPath = [...path, dependency];
      const existing = found.get(dependency.to);
      if (!existing || depth < existing.depth) found.set(dependency.to, { depth, path: nextPath });
      if (depth < components.length && !path.some((item) => item.from === dependency.to)) visit(dependency.to, depth + 1, nextPath);
    });
  };
  visit(id, 1, []);
  return [...found.entries()].map(([componentId, details]) => ({ component: getComponent(componentId), ...details })).sort((a, b) => a.depth - b.depth);
}

function renderImpact(id) {
  const component = getComponent(id);
  if (!component) return;
  const impacted = downstreamImpact(id);
  $("#impact-title").textContent = `Downstream of ${component.name}`;
  $("#impact-summary").innerHTML = `<span class="impact-big">${impacted.length}</span><span><strong>evidence-backed dependent${impacted.length === 1 ? "" : "s"}</strong><small>reachable from ${escapeHtml(component.name)}</small></span>`;
  $("#impact-list").innerHTML = impacted.length ? impacted.map((item) => `<article class="impact-row"><span class="impact-depth">${item.depth}</span><div class="impact-row-main"><strong>${escapeHtml(item.component.name)}</strong><small>${escapeHtml(item.component.kind)} · ${escapeHtml(item.component.owner)}</small><div class="impact-path">${item.path.map((step) => `${escapeHtml(getComponent(step.from).name)} <span>→</span> ${escapeHtml(getComponent(step.to).name)}`).join('<i class="path-separator"> / </i>')}</div><div class="impact-evidence">${item.path.flatMap((step) => step.evidence).filter((value, index, array) => array.indexOf(value) === index).map((evidenceId) => { const evidence = getEvidence(evidenceId); return `<span class="citation-chip" title="${escapeHtml(evidence.path)} ${escapeHtml(evidence.lines)}">✓ ${escapeHtml(evidence.label)}</span>`; }).join("")}</div></div></article>`).join("") : `<div class="empty-impact"><span>◎</span><strong>No downstream dependencies are mapped</strong><p>Incoming dependencies remain available in the system flow and are not shown as impact on dependents.</p></div>`;
}

function renderSlidesOutline() {
  $("#slide-outline").innerHTML = presentationSlides.map((slide, index) => `<button class="outline-row${index === 0 ? " active" : ""}" data-slide-index="${index}" type="button"><span class="outline-number">${String(index + 1).padStart(2, "0")}</span><span><strong>${escapeHtml(slide.title)}</strong><small>${escapeHtml(slide.kicker.split(" · ")[0].toLowerCase())}</small></span><span class="outline-check">✓</span></button>`).join("");
  $$("[data-slide-index]").forEach((button) => button.addEventListener("click", () => startPresentation(Number(button.dataset.slideIndex))));
}

function componentSlide(component) {
  return `<div class="presentation-component"><span class="component-avatar ${component.source}">${escapeHtml(component.icon)}</span><span><strong>${escapeHtml(component.name)}</strong><small>${escapeHtml(component.responsibility)}</small></span><span class="tiny-check">✓ ${component.evidence.length} references</span></div><div class="presentation-citations">${component.evidence.map((evidence) => `<span class="presentation-citation"><strong>${escapeHtml(evidence.label)}</strong><code>${escapeHtml(evidence.path)} ${escapeHtml(evidence.lines)}</code></span>`).join("")}</div>`;
}

function updateSlide() {
  const slide = activeDeck[currentSlide];
  $("#presentation-counter").textContent = `${String(currentSlide + 1).padStart(2, "0")} / ${String(activeDeck.length).padStart(2, "0")}`;
  $("#presentation-kicker").textContent = slide.kicker;
  $("#presentation-title").textContent = slide.title;
  $("#presentation-description").textContent = slide.description;
  $("#presentation-body").innerHTML = slide.render ? slide.render() : componentSlide(getComponent(slide.component));
  $("#presentation").classList.toggle("wide", Boolean(slide.render));
  $("#presentation").scrollTop = 0;
  $("#presentation-prev").disabled = currentSlide === 0;
  $("#presentation-next").textContent = currentSlide === activeDeck.length - 1 ? "Finish ✓" : "Next →";
}

function startPresentation(index = 0, deck = presentationSlides) {
  activeDeck = deck;
  currentSlide = index;
  $("#presentation").hidden = false;
  document.body.classList.add("presenting");
  updateSlide();
  $("#presentation-close").focus();
}

function stopPresentation() {
  $("#presentation").hidden = true;
  document.body.classList.remove("presenting");
}

function navigate(viewName) {
  const view = $(`#view-${viewName}`);
  if (!view) return;
  $$(".view-panel").forEach((panel) => panel.classList.toggle("active", panel === view));
  $$(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === viewName));
  $("#breadcrumb-current").textContent = view.dataset.title;
  refreshEnvironment();
  history.replaceState(null, "", `#${viewName}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function refreshEnvironment() {
  $("#env-label").textContent = $(".view-panel.active").dataset.env ?? "DEMO DATA";
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3600);
}

function setupEvents() {
  $$(".nav-link").forEach((link) => link.addEventListener("click", (event) => { event.preventDefault(); navigate(link.dataset.view); }));
  $$("[data-navigate]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.navigate)));
  $$("[data-start-presentation]").forEach((button) => button.addEventListener("click", () => startPresentation()));
  $("#flow-reset").addEventListener("click", () => selectComponent("storefront"));
  $("#search-toggle").addEventListener("click", () => {
    $(".search-box").classList.add("is-open");
    $("#global-search").focus();
  });
  $$("[data-source-filter]").forEach((tab) => tab.addEventListener("click", () => {
    $$("[data-source-filter]").forEach((entry) => { entry.classList.toggle("active", entry === tab); entry.setAttribute("aria-selected", String(entry === tab)); });
    renderComponentList(tab.dataset.sourceFilter);
    const first = components.find((component) => tab.dataset.sourceFilter === "all" || component.source === tab.dataset.sourceFilter);
    if (first) { selectedAnalyzerId = first.id; renderAnalyzerDetail(first.id); }
  }));
  $("#impact-select").addEventListener("change", (event) => renderImpact(event.target.value));
  $("#presentation-close").addEventListener("click", stopPresentation);
  $("#presentation-prev").addEventListener("click", () => { if (currentSlide > 0) { currentSlide--; updateSlide(); } });
  $("#presentation-next").addEventListener("click", () => { if (currentSlide < activeDeck.length - 1) { currentSlide++; updateSlide(); } else stopPresentation(); });
  document.addEventListener("keydown", (event) => {
    if ($("dialog[open]")) return;
    if (event.key === "Escape" && !$("#presentation").hidden) stopPresentation();
    if (!$("#presentation").hidden && event.key === "ArrowRight" && currentSlide < activeDeck.length - 1) { currentSlide++; updateSlide(); }
    if (!$("#presentation").hidden && event.key === "ArrowLeft" && currentSlide > 0) { currentSlide--; updateSlide(); }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); $("#global-search").focus(); }
  });
  $("#global-search").addEventListener("input", (event) => {
    const query = event.target.value.trim().toLowerCase();
    $$(".search-match").forEach((element) => element.classList.remove("search-match"));
    if (!query) return;
    const componentMatch = components.find((component) => component.name.toLowerCase().startsWith(query))
      ?? components.find((component) => `${component.name} ${component.kind} ${component.responsibility}`.toLowerCase().includes(query));
    const integrationMatch = integrations.find((integration) => `${integration.name} ${integration.endpoint} ${integration.owner} ${integration.target} ${integration.description}`.toLowerCase().includes(query));
    if (componentMatch) {
      if (!$("#view-analyzers").classList.contains("active")) navigate("analyzers");
      $$("[data-source-filter]").forEach((tab) => { tab.classList.toggle("active", tab.dataset.sourceFilter === "all"); tab.setAttribute("aria-selected", String(tab.dataset.sourceFilter === "all")); });
      selectedAnalyzerId = componentMatch.id;
      renderComponentList();
      renderAnalyzerDetail(componentMatch.id);
    } else if (integrationMatch) {
      navigate("integrations");
      const match = $(`#integration-${integrationMatch.id}`);
      match.classList.add("search-match");
      match.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
  $("#global-search").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.currentTarget.value = "";
      event.currentTarget.blur();
      $(".search-box").classList.remove("is-open");
      $$(".search-match").forEach((element) => element.classList.remove("search-match"));
    }
  });
  $$(".workspace-switcher,.profile-button,.icon-button:not(.small),.help-button").forEach((button) => button.addEventListener("click", () => showToast("Live workspace settings and notifications are not connected in the sample milestone.")));
}

function initialize() {
  $("#impact-select").innerHTML = components.map((component) => `<option value="${component.id}">${escapeHtml(component.name)}</option>`).join("");
  renderDiagram($("#overview-diagram"), true);
  renderDiagram($("#flow-diagram"));
  renderFlowDetail(selectedComponentId);
  renderMetrics();
  renderRecent();
  renderSourceSummary();
  renderComponentList();
  renderAnalyzerDetail(selectedAnalyzerId);
  renderIntegrations();
  renderImpact(selectedComponentId);
  renderSlidesOutline();
  setupEvents();
  initKt({ startPresentation, showToast, refreshEnvironment });
  const requestedView = location.hash.replace("#", "");
  if (requestedView && $(`#view-${requestedView}`)) navigate(requestedView);
}

initialize();
