const squash = (text) => text.replace(/\s+/g, " ").trim();

/** Resolves a citation to the source lines, metadata, row counts, or personal confirmation behind it. */
export function resolveRef(content, extract, key) {
  const ref = content.refs[key];
  if (!ref) return { key, error: `Unknown reference "${key}"` };

  if (ref.org) {
    const data = extract[ref.org];
    if (data === undefined) return { key, ref, error: `No extracted metadata for "${ref.org}"` };
    return { key, ref, kind: "org", label: ref.label, data };
  }

  if (ref.count) {
    const data = extract.counts?.[ref.count];
    if (data === undefined) return { key, ref, error: `No row counts for "${ref.count}"` };
    return { key, ref, kind: "count", label: ref.label, data };
  }

  if (ref.statement) {
    if (!ref.by || !ref.date) return { key, ref, error: `Statement "${key}" must say who confirmed it and when` };
    return { key, ref, kind: "statement", label: ref.label };
  }

  const name = ref.file ?? ref.class;
  const source = ref.file ? extract.files?.[ref.file] : extract.classes?.[ref.class];
  if (!source) return { key, ref, error: `${name} was not extracted` };
  const [start, end] = ref.lines;
  const all = source.body.split(/\r?\n/);
  if (start < 1 || end < start || end > all.length) return { key, ref, error: `${name} has no lines ${start}-${end}` };
  return {
    key,
    ref,
    kind: "code",
    label: ref.label,
    source: source.path ?? name,
    lines: all.slice(start - 1, end).map((text, index) => ({ number: start + index, text }))
  };
}

function collectCitations(node, path = "content", found = []) {
  if (Array.isArray(node)) {
    node.forEach((item, index) => collectCitations(item, `${path}[${index}]`, found));
  } else if (node && typeof node === "object") {
    for (const [name, value] of Object.entries(node)) {
      if (name === "cite") found.push({ path, keys: value });
      else collectCitations(value, `${path}.${name}`, found);
    }
  }
  return found;
}

/** Returns a list of problems; an empty list means every citation still matches its source. */
export function verifyModule(content, extract) {
  const problems = [];
  const { refs, ...claims } = content;

  for (const [key, ref] of Object.entries(refs)) {
    const resolved = resolveRef(content, extract, key);
    if (resolved.error) {
      problems.push(resolved.error);
      continue;
    }
    if (resolved.kind === "statement") continue;
    if (!ref.expect) {
      problems.push(`Reference "${key}" has no expected text`);
      continue;
    }
    const actual = resolved.kind === "code"
      ? resolved.lines.map((line) => line.text).join("\n")
      : JSON.stringify(resolved.data);
    if (!squash(actual).includes(squash(ref.expect))) {
      problems.push(`Reference "${key}" no longer matches its source: expected "${ref.expect}"`);
    }
  }

  for (const { path, keys } of collectCitations(claims)) {
    if (!keys.length) problems.push(`${path} has no evidence`);
    keys.filter((key) => !refs[key]).forEach((key) => problems.push(`${path} cites unknown reference "${key}"`));
  }
  return problems;
}
