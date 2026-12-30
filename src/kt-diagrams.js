const LINE = 18;
const PAD = 12;

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

const citeAttributes = (item, name) => item.cite?.length
  ? ` data-cite="${escapeHtml(item.cite.join(","))}" tabindex="0" role="button" aria-label="${escapeHtml(name)}. Show evidence"`
  : "";

function markers(id) {
  return `<defs>
    <marker id="${id}-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="kt-marker-open" d="M1 1 L9 5 L1 9"></path></marker>
    <marker id="${id}-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="kt-marker-solid" d="M0 0 L10 5 L0 10 z"></path></marker>
    <marker id="${id}-diamond" viewBox="0 0 16 10" refX="1" refY="5" markerWidth="14" markerHeight="9" orient="auto"><path class="kt-marker-solid" d="M1 5 L8 1 L15 5 L8 9 z"></path></marker>
  </defs>`;
}

function nodeHeight(node) {
  const header = PAD + (node.stereotype ? 16 : 0) + LINE + 8;
  const body = (node.sections ?? []).reduce((total, lines) => total + lines.length * LINE + PAD, 0);
  return header + body;
}

function anchor(node, side, offset = 0.5) {
  if (side === "l") return [node.x, node.y + node.h * offset];
  if (side === "r") return [node.x + node.w, node.y + node.h * offset];
  if (side === "t") return [node.x + node.w * offset, node.y];
  return [node.x + node.w * offset, node.y + node.h];
}

/** Elbow path between two anchors, with the label placed on its longest segment. */
function route(edge, from, to) {
  const [fromSide, toSide] = edge.sides;
  const [x1, y1] = anchor(from, fromSide, edge.at?.[0]);
  let [x2, y2] = anchor(to, toSide, edge.at?.[1]);
  const vertical = (side) => side === "t" || side === "b";
  // Straighten connectors that are only slightly out of line.
  if (vertical(fromSide) && vertical(toSide) && Math.abs(x1 - x2) < 14) x2 = x1;
  if (!vertical(fromSide) && !vertical(toSide) && Math.abs(y1 - y2) < 14) y2 = y1;
  let points;
  if (vertical(fromSide) && vertical(toSide)) {
    const middle = (y1 + y2) / 2;
    points = [[x1, y1], [x1, middle], [x2, middle], [x2, y2]];
  } else if (!vertical(fromSide) && !vertical(toSide)) {
    const middle = (x1 + x2) / 2;
    points = [[x1, y1], [middle, y1], [middle, y2], [x2, y2]];
  } else {
    points = vertical(fromSide) ? [[x1, y1], [x1, y2], [x2, y2]] : [[x1, y1], [x2, y1], [x2, y2]];
  }
  let longest = { length: -1, x: x1, y: y1 };
  if (x1 === x2 || y1 === y2) {
    longest = { length: 0, x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  } else {
    points.slice(1).forEach(([x, y], index) => {
      const [previousX, previousY] = points[index];
      const length = Math.hypot(x - previousX, y - previousY);
      if (length > longest.length) longest = { length, x: (x + previousX) / 2, y: (y + previousY) / 2 };
    });
  }
  return { path: `M${points.map((point) => point.join(" ")).join(" L")}`, label: longest };
}

/** Renders flowcharts, UML class diagrams, and data models from positioned boxes. */
export function renderBoxDiagram(diagram, id) {
  const nodes = new Map(diagram.nodes.map((node) => [node.id, { ...node, h: nodeHeight(node) }]));
  const width = Math.max(...[...nodes.values()].map((node) => node.x + node.w)) + 12;
  const height = Math.max(...[...nodes.values()].map((node) => node.y + node.h)) + 12;

  const edges = (diagram.edges ?? []).map((edge) => {
    const { path, label } = route(edge, nodes.get(edge.from), nodes.get(edge.to));
    const start = edge.style === "contains" ? ` marker-start="url(#${id}-diamond)"` : "";
    const end = edge.style === "contains" ? "" : ` marker-end="url(#${id}-arrow)"`;
    const labelWidth = (edge.label ?? "").length * 6.6 + 12;
    const text = edge.label
      ? `<rect class="kt-edge-label-bg" x="${label.x - labelWidth / 2}" y="${label.y - 10}" width="${labelWidth}" height="20" rx="4"></rect><text class="kt-edge-label" x="${label.x}" y="${label.y + 4}">${escapeHtml(edge.label)}</text>`
      : "";
    return `<g class="kt-edge ${escapeHtml(edge.style ?? "")} ${escapeHtml(edge.tone ?? "")}"><path d="${path}"${start}${end}></path>${text}</g>`;
  }).join("");

  const boxes = [...nodes.values()].map((node) => {
    let y = node.y + PAD;
    const parts = [];
    if (node.stereotype) {
      parts.push(`<text class="kt-stereotype" x="${node.x + node.w / 2}" y="${y + 10}">${escapeHtml(node.stereotype)}</text>`);
      y += 16;
    }
    parts.push(`<text class="kt-box-title" x="${node.x + node.w / 2}" y="${y + 13}">${escapeHtml(node.title)}</text>`);
    y += LINE + 8;
    (node.sections ?? []).forEach((lines) => {
      parts.push(`<line class="kt-divider" x1="${node.x}" x2="${node.x + node.w}" y1="${y - 2}" y2="${y - 2}"></line>`);
      lines.forEach((line, index) => parts.push(`<text class="kt-box-line" x="${node.x + 12}" y="${y + 15 + index * LINE}">${escapeHtml(line)}</text>`));
      y += lines.length * LINE + PAD;
    });
    return `<g class="kt-box ${escapeHtml(node.tone ?? "")}"${citeAttributes(node, node.title)}><rect x="${node.x}" y="${node.y}" width="${node.w}" height="${node.h}" rx="8"></rect>${parts.join("")}</g>`;
  }).join("");

  return `<svg class="kt-svg" viewBox="0 0 ${width} ${height}" style="--natural-width:${width}px" role="group" aria-label="${escapeHtml(diagram.title)}">${markers(id)}${edges}${boxes}</svg>`;
}

/** Renders a UML sequence diagram. Items are messages, or alt / opt / else / end fragment markers. */
export function renderSequence(diagram, id) {
  const spacing = 250;
  const left = 110;
  const top = 74;
  const x = new Map(diagram.participants.map((participant, index) => [participant.id, left + index * spacing]));
  const width = left * 2 + (diagram.participants.length - 1) * spacing;
  const body = [];
  const frames = [];
  const open = [];
  let y = top + 20;

  diagram.items.forEach((item) => {
    const kind = item.alt ? "alt" : item.opt ? "opt" : null;
    if (kind) {
      open.push({ y, depth: open.length });
      body.push(`<text class="kt-fragment-kind" x="${26 + (open.length - 1) * 10}" y="${y + 16}">${kind}</text><text class="kt-fragment-guard" x="${62 + (open.length - 1) * 10}" y="${y + 16}">[${escapeHtml(item[kind])}]</text>`);
      y += 44;
    } else if (item.else) {
      const inset = 14 + (open.length - 1) * 10;
      body.push(`<line class="kt-fragment-split" x1="${inset}" x2="${width - inset}" y1="${y - 12}" y2="${y - 12}"></line><text class="kt-fragment-guard" x="${inset + 12}" y="${y + 6}">[${escapeHtml(item.else)}]</text>`);
      y += 34;
    } else if (item.end) {
      const frame = open.pop();
      const inset = 14 + frame.depth * 10;
      frames.push(`<rect class="kt-fragment" x="${inset}" y="${frame.y}" width="${width - inset * 2}" height="${y - frame.y - 8}" rx="6"></rect>`);
      y += 14;
    } else {
      const from = x.get(item.from);
      const to = x.get(item.to);
      const isSelf = item.from === item.to;
      const line = isSelf
        ? `<path d="M${from} ${y} h34 v18 h-28" marker-end="url(#${id}-solid)"></path>`
        : `<path d="M${from} ${y} H${to + (to > from ? -2 : 2)}" marker-end="url(#${id}-${item.reply ? "arrow" : "solid"})"></path>`;
      const text = isSelf
        ? `<text class="kt-message-text self" x="${from + 42}" y="${y + 13}">${escapeHtml(item.text)}</text>`
        : `<text class="kt-message-text" x="${(from + to) / 2}" y="${y - 7}">${escapeHtml(item.text)}</text>`;
      const hit = isSelf
        ? `<rect class="kt-hit" x="${from}" y="${y - 6}" width="230" height="30"></rect>`
        : `<rect class="kt-hit" x="${Math.min(from, to)}" y="${y - 22}" width="${Math.abs(to - from)}" height="30"></rect>`;
      body.push(`<g class="kt-message ${item.reply ? "reply" : ""} ${escapeHtml(item.tone ?? "")}"${citeAttributes(item, item.text)}>${hit}${line}${text}</g>`);
      y += isSelf ? 48 : 42;
    }
  });

  const height = y + 10;
  const lifelines = diagram.participants.map((participant) => {
    const center = x.get(participant.id);
    return `<line class="kt-lifeline" x1="${center}" x2="${center}" y1="${top - 14}" y2="${height - 6}"></line><g class="kt-participant ${escapeHtml(participant.tone ?? "")}"><rect x="${center - 104}" y="10" width="208" height="50" rx="8"></rect><text class="kt-box-title" x="${center}" y="31">${escapeHtml(participant.title)}</text><text class="kt-stereotype" x="${center}" y="49">${escapeHtml(participant.subtitle)}</text></g>`;
  }).join("");

  return `<svg class="kt-svg" viewBox="0 0 ${width} ${height}" style="--natural-width:${width}px" role="group" aria-label="${escapeHtml(diagram.title)}">${markers(id)}${frames.join("")}${lifelines}${body.join("")}</svg>`;
}
