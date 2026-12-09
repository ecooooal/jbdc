#!/usr/bin/env node
/**
 * Speech/extraction boundary guard.
 *
 * The Transcript is the only data that crosses from the speech package to the
 * extraction package (#174). `speech/` learns nothing of fields, so a speech
 * file may not import the extraction package, the LLM runtime, or the FieldDef
 * contract. The check resolves every import to a path so an alias, a relative
 * walk, a dynamic import, and a type-only import are all caught.
 *
 * Runs from `pnpm check`, pre-commit, and CI.
 *
 * Usage: `node scripts/check-speech-boundary.mjs [directory]`. The directory
 * defaults to `src/features/speech`; the suite drives the script as a command
 * over a temporary directory to exercise each rule.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
const SPEECH = join(SRC, "features", "speech");
const EXTRACTION = "src/features/extraction";
const LLM_RUNTIME = /^llama\.rn(?:\/|$)/;
const SOURCE_FILE = /\.(?:ts|tsx)$/;

function toPosix(path) {
  return path.split(sep).join("/");
}

/** Absolute path for a relative or `@/` specifier; null for a bare package. */
function resolveSpecifier(importer, specifier) {
  if (specifier.startsWith("@/")) return resolve(SRC, specifier.slice(2));
  if (specifier.startsWith(".")) return resolve(dirname(importer), specifier);
  return null;
}

/**
 * The rules a speech import breaks, given the raw specifier, the repo-relative
 * target a local specifier resolves to (or null), and the names it takes.
 * Exported so the rule can be exercised without touching the filesystem.
 */
export function speechBoundaryViolations({ specifier, targetRel = null, names = [] }) {
  const violations = [];

  if (LLM_RUNTIME.test(specifier)) {
    violations.push("imports the LLM runtime (llama.rn); the extraction package owns it");
  }

  if (targetRel !== null && (targetRel === EXTRACTION || targetRel.startsWith(`${EXTRACTION}/`))) {
    violations.push("imports the extraction package; only the Transcript crosses from speech");
  }

  if (names.includes("FieldDef")) {
    violations.push("imports FieldDef; the field contract belongs to the extraction package");
  }

  return violations;
}

/** Names an import clause takes: the default, plus each named binding. */
function importedNames(clause) {
  if (!clause) return [];

  const names = [];
  if (clause.name) names.push(clause.name.text);
  if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
    for (const element of clause.namedBindings.elements) {
      names.push((element.propertyName ?? element.name).text);
    }
  }
  return names;
}

/** Names an export declaration takes from its source. */
function exportedNames(clause) {
  if (!clause || !ts.isNamedExports(clause)) return [];
  return clause.elements.map((element) => (element.propertyName ?? element.name).text);
}

/** Every import-like record in a file, including dynamic import and require. */
function importRecords(source) {
  const records = [];

  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      records.push({
        node,
        specifier: node.moduleSpecifier.text,
        names: importedNames(node.importClause),
      });
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      records.push({
        node,
        specifier: node.moduleSpecifier.text,
        names: exportedNames(node.exportClause),
      });
    } else if (
      ts.isCallExpression(node) &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === "require";

      if (isDynamicImport || isRequire) {
        records.push({ node, specifier: node.arguments[0].text, names: [] });
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(source);
  return records;
}

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;

    const full = join(directory, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (SOURCE_FILE.test(entry.name)) yield full;
  }
}

function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

function main(directory) {
  const violations = [];

  for (const file of sourceFiles(directory)) {
    const text = readFileSync(file, "utf8");
    const importerRel = toPosix(relative(ROOT, file));
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);

    for (const record of importRecords(source)) {
      const target = resolveSpecifier(file, record.specifier);
      const targetRel = target ? toPosix(relative(ROOT, target)) : null;

      for (const violation of speechBoundaryViolations({
        specifier: record.specifier,
        targetRel,
        names: record.names,
      })) {
        violations.push(
          `${importerRel}:${lineAt(text, record.node.getStart(source))}  ${violation}`,
        );
      }
    }
  }

  if (violations.length > 0) {
    console.error(`Speech boundary violations (${violations.length}):\n`);
    for (const violation of violations) console.error(`  ${violation}`);
    process.exit(1);
  }

  console.log("Speech boundaries OK.");
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) main(process.argv[2] ? resolve(ROOT, process.argv[2]) : SPEECH);
