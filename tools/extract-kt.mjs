// Usage: node tools/extract-kt.mjs <module-id> [--verify-only]
//
// Reads local-data/kt/<module-id>.content.json, collects the sources it asks for, writes
// <module-id>.extract.json, and checks every citation against them.
//
// A module can use a Salesforce org ("org") or a project folder ("folder").
// - Org: read-only. Runs only `sf data query` against metadata, never business records.
// - Folder: copies the text files and images listed. It refuses CSV files long enough to
//   hold records; those can only be summarized as row counts.
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join, relative, resolve } from "node:path";
import { verifyModule } from "../src/kt-evidence.js";

const [moduleId, flag] = process.argv.slice(2);
if (!moduleId || !/^[\w-]+$/.test(moduleId)) {
  console.error("Usage: node tools/extract-kt.mjs <module-id> [--verify-only]");
  process.exit(2);
}

const contentPath = join("local-data", "kt", `${moduleId}.content.json`);
const extractPath = join("local-data", "kt", `${moduleId}.extract.json`);
const content = JSON.parse(readFileSync(contentPath, "utf8"));
const config = content.extract;

function assertNames(names) {
  const invalid = names.filter((name) => !/^\w+$/.test(name));
  if (invalid.length) throw new Error(`Invalid metadata name: ${invalid.join(", ")}`);
  return names;
}

const quoted = (names) => assertNames(names).map((name) => `'${name}'`).join(",");

function createQuery(org) {
  if (!/^[\w.@-]+$/.test(org)) throw new Error(`Invalid org alias: ${org}`);
  const folder = mkdtempSync(join(tmpdir(), "kt-"));
  const file = join(folder, "query.soql");
  const query = (soql, tooling = true) => {
    writeFileSync(file, soql);
    let output;
    try {
      output = execSync(`sf data query --file "${file}" --target-org ${org} --json${tooling ? " --use-tooling-api" : ""}`, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      // sf reports query errors as JSON on stdout with a non-zero exit code.
      if (!error.stdout) throw error;
      output = error.stdout;
    }
    const response = JSON.parse(output);
    if (response.status !== 0) throw new Error(`${response.message}\nQuery: ${soql}`);
    return response.result.records;
  };
  return { query, close: () => rmSync(folder, { recursive: true, force: true }) };
}

function extractOrg() {
  const { query, close } = createQuery(config.org);
  try {
    const classRows = query(`SELECT Id, Name, Body, ApiVersion, IsValid, LastModifiedDate FROM ApexClass WHERE NamespacePrefix = null AND Name IN (${quoted(config.classes)})`);
    const missing = config.classes.filter((name) => !classRows.some((row) => row.Name === name));
    if (missing.length) throw new Error(`Not found in ${config.org}: ${missing.join(", ")}`);

    const result = {
      org: config.org,
      extractedAt: new Date().toISOString(),
      classes: Object.fromEntries(classRows.map((row) => [row.Name, { apiVersion: row.ApiVersion, lastModified: row.LastModifiedDate, body: row.Body }])),
      validity: Object.fromEntries(classRows.map((row) => [row.Name, row.IsValid ? "valid" : "invalid"]))
    };

    result.coverage = query(`SELECT ApexClassOrTrigger.Name, NumLinesCovered, NumLinesUncovered FROM ApexCodeCoverageAggregate WHERE ApexClassOrTrigger.Name IN (${quoted(config.classes)})`)
      .map((row) => ({ name: row.ApexClassOrTrigger.Name, covered: row.NumLinesCovered, total: row.NumLinesCovered + row.NumLinesUncovered }))
      .filter((row) => row.total > 0);

    result.usedBy = Object.fromEntries(config.usedBy.map((name) => {
      const { Id } = classRows.find((row) => row.Name === name);
      const rows = query(`SELECT MetadataComponentName, MetadataComponentType FROM MetadataComponentDependency WHERE RefMetadataComponentId = '${Id}'`);
      return [name, rows.map((row) => ({ name: row.MetadataComponentName, type: row.MetadataComponentType }))];
    }));

    const endpointId = classRows.find((row) => row.Name === config.endpointClass).Id;
    result.access = query(`SELECT Parent.Label, Parent.IsOwnedByProfile, Parent.Profile.Name FROM SetupEntityAccess WHERE SetupEntityId = '${endpointId}'`, false)
      .map(({ Parent }) => (Parent.IsOwnedByProfile ? { type: "Profile", name: Parent.Profile.Name } : { type: "Permission set", name: Parent.Label }))
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));

    result.fields = Object.fromEntries(Object.entries(config.fields).map(([object, names]) => {
      assertNames([object]);
      const rows = query(`SELECT QualifiedApiName, Label, DataType, IsIndexed FROM FieldDefinition WHERE EntityDefinition.QualifiedApiName = '${object}' AND QualifiedApiName IN (${quoted(names)})`);
      return [object, rows.map((row) => ({ name: row.QualifiedApiName, label: row.Label, type: row.DataType, indexed: row.IsIndexed }))];
    }));

    result.absentClasses = {};
    if (config.absentClasses?.length) {
      const present = query(`SELECT Name FROM ApexClass WHERE Name IN (${quoted(config.absentClasses)})`).map((row) => row.Name);
      result.absentClasses = Object.fromEntries(config.absentClasses.map((name) => [name, present.includes(name) ? "present" : "not in org"]));
    }

    result.picklistChecks = (config.picklistChecks ?? []).map(({ object, field, contains }) => {
      assertNames([object, field]);
      const values = query(`SELECT Value FROM PicklistValueInfo WHERE EntityParticle.EntityDefinition.QualifiedApiName = '${object}' AND EntityParticle.QualifiedApiName = '${field}'`, false).map((row) => row.Value);
      return { field: `${object}.${field}`, contains, valuesChecked: values.length, matches: values.filter((value) => value.includes(contains)) };
    });
    return result;
  } finally {
    close();
  }
}

const MAX_CSV_ROWS = 60;
const MAX_COUNT_VALUES = 12;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[index + 1] === '"') cell += text[++index];
      else quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === ",") { row.push(cell); cell = ""; }
    else if (character === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (character !== "\r") cell += character;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function extractFolder() {
  const folder = resolve(config.folder);
  const locate = (path) => {
    const full = resolve(folder, path);
    if (relative(folder, full).startsWith("..")) throw new Error(`Outside the project folder: ${path}`);
    return full;
  };
  const readText = (path) => readFileSync(locate(path), "utf8").replace(/^\uFEFF/, "");

  const files = Object.fromEntries(Object.entries(config.files).map(([name, path]) => {
    const body = readText(path);
    if (extname(path).toLowerCase() === ".csv" && parseCsv(body).length > MAX_CSV_ROWS) {
      throw new Error(`${path} may contain records. Use "counts" instead of copying it.`);
    }
    return [name, { path, body }];
  }));

  const counts = Object.fromEntries((config.counts ?? []).map(({ name, file, column, before }) => {
    const [header, ...rows] = parseCsv(readText(file));
    const position = header.indexOf(column);
    if (position < 0) throw new Error(`${file} has no column ${column}`);
    const values = {};
    for (const row of rows) {
      const value = before ? row[position].split(before)[0] : row[position];
      values[value] = (values[value] ?? 0) + 1;
      if (Object.keys(values).length > MAX_COUNT_VALUES) throw new Error(`${file}: ${column} has too many different values to be a category`);
    }
    return [name, { path: file, column, values }];
  }));

  const imageFolder = join("local-data", "kt", moduleId);
  if (config.images?.length) mkdirSync(imageFolder, { recursive: true });
  for (const image of config.images ?? []) copyFileSync(locate(image), join(imageFolder, basename(image)));

  return { source: config.sourceName, extractedAt: new Date().toISOString(), files, counts };
}

let extracted;
if (flag === "--verify-only") {
  extracted = JSON.parse(readFileSync(extractPath, "utf8"));
} else {
  extracted = config.folder ? extractFolder() : extractOrg();
  writeFileSync(extractPath, JSON.stringify(extracted, null, 2));
  const sources = extracted.files ?? extracted.classes;
  console.log(`Read ${Object.keys(sources).length} source files from ${extracted.source ?? extracted.org}.`);
}

const problems = verifyModule(content, extracted);
if (problems.length) {
  console.error(`Evidence check failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
const statements = Object.values(content.refs).filter((ref) => ref.statement).length;
console.log(`Evidence check passed: ${Object.keys(content.refs).length - statements} references match ${extracted.source ?? extracted.org}${statements ? `, ${statements} confirmed by a person` : ""}.`);
