#!/usr/bin/env node
/**
 * Ticks and unticks a ticket's acceptance criteria, and applies body edits,
 * without a hand-written patch per pass.
 *
 * Usage: `node scripts/tick-issue.mjs <plan.json> [--dry-run]`
 *
 * A plan is one JSON object:
 *
 *   {
 *     "issue": 112,
 *     "tick": ["the criterion's own wording", "..."],
 *     "untick": ["..."],
 *     "replace": [{ "find": "old sentence", "with": "new sentence" }]
 *   }
 *
 * Every needle must match exactly one line (or, for `replace`, exactly one
 * place in the body), and a tick must land on an unticked line. A miss, an
 * ambiguity, a line already in the target state, or an unmatched `replace`
 * aborts the whole plan and exits non-zero before anything is written: the
 * common failure is a needle that no longer exists because the body moved or
 * its checkboxes were stripped, and silence there leaves a ticket looking
 * updated when it is not.
 *
 * Writes through `gh issue edit --body-file`. It never closes an issue and
 * never touches labels; closure belongs to the user.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const planPath = args.find((arg) => arg !== "--dry-run");

if (!planPath) {
  console.error("usage: node scripts/tick-issue.mjs <plan.json> [--dry-run]");
  process.exit(2);
}

const plan = JSON.parse(readFileSync(planPath, "utf8"));
const issue = plan.issue;

if (!Number.isInteger(issue)) {
  console.error(`${planPath}: "issue" must be the ticket number`);
  process.exit(2);
}

const UNTICKED = /^(\s*)- \[ \] (.*)$/;
const TICKED = /^(\s*)- \[[xX]\] (.*)$/;

const raw = execFileSync("gh", ["issue", "view", String(issue), "--json", "body"], {
  encoding: "utf8",
});
const lines = JSON.parse(raw).body.split("\n");
const errors = [];
const changed = [];

/** The nearest heading above a line, so an ambiguous needle can be placed. */
function sectionOf(index) {
  for (let at = index; at >= 0; at -= 1) {
    const heading = lines[at].match(/^#{1,6}\s+(.*)$/);
    if (heading) return heading[1];
  }

  return "top";
}

/** Marks the one line a needle names, or records why it cannot. */
function mark(needle, direction) {
  const from = direction === "tick" ? UNTICKED : TICKED;
  const to = direction === "tick" ? "- [x]" : "- [ ]";

  const hits = lines.flatMap((line, index) => (line.includes(needle) ? [index] : []));

  if (hits.length === 0) {
    errors.push(`${direction} "${needle}": no line contains it`);
    return;
  }

  if (hits.length > 1) {
    const candidates = hits
      .map((index) => `line ${index + 1} (${sectionOf(index)}): ${lines[index].trim()}`)
      .join("\n  ");
    errors.push(
      `${direction} "${needle}": ${hits.length} lines contain it; add enough of one line to name it:\n  ${candidates}`,
    );
    return;
  }

  const [index] = hits;
  const line = lines[index];

  if (TICKED.test(line) && direction === "tick") {
    errors.push(`tick "${needle}": already ticked`);
    return;
  }

  if (UNTICKED.test(line) && direction === "untick") {
    errors.push(`untick "${needle}": already unticked`);
    return;
  }

  if (!from.test(line)) {
    errors.push(`${direction} "${needle}": the line is not a checkbox criterion`);
    return;
  }

  lines[index] = line.replace(from, (_, indent, text) => `${indent}${to} ${text}`);
  changed.push(`${direction}: ${lines[index]}`);
}

for (const needle of plan.tick ?? []) mark(needle, "tick");
for (const needle of plan.untick ?? []) mark(needle, "untick");

for (const edit of plan.replace ?? []) {
  if (!edit.find || typeof edit.with !== "string") {
    errors.push(`replace: needs "find" and a string "with"`);
    continue;
  }

  let body = lines.join("\n");
  const at = body.indexOf(edit.find);
  const twice = at >= 0 && body.indexOf(edit.find, at + 1) >= 0;

  if (at < 0) {
    errors.push(`replace "${edit.find.slice(0, 60)}": not found`);
    continue;
  }

  if (twice) {
    errors.push(`replace "${edit.find.slice(0, 60)}": found more than once`);
    continue;
  }

  body = body.slice(0, at) + edit.with + body.slice(at + edit.find.length);
  lines.length = 0;
  lines.push(...body.split("\n"));
  changed.push(`replace: ${edit.find.slice(0, 60)}…`);
}

if (errors.length > 0) {
  for (const error of errors) console.error(`- ${error}`);
  console.error(`#${issue}: ${errors.length} problem(s); nothing written`);
  process.exit(1);
}

const body = lines.join("\n");
const ticked = lines.filter((line) => TICKED.test(line)).length;
const unticked = lines.filter((line) => UNTICKED.test(line)).length;

for (const line of changed) console.log(line);

if (dryRun) {
  console.log(`#${issue}: dry run — ${ticked} ticked, ${unticked} unticked, nothing written`);
  process.exit(0);
}

const dir = mkdtempSync(join(tmpdir(), "tick-issue-"));
const file = join(dir, "body.md");

try {
  writeFileSync(file, body);
  execFileSync("gh", ["issue", "edit", String(issue), "--body-file", file], {
    stdio: "inherit",
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`#${issue}: ${ticked} ticked, ${unticked} unticked`);
