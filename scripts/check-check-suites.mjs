#!/usr/bin/env node
/**
 * Check-suite guard.
 *
 * `CODING_STANDARDS.md`: a check script ships with a suite that drives it as a
 * command over a fixture, so its rules are proved rather than asserted by hand.
 * This check records the debt for the guards written before that rule; the
 * baseline only shrinks, by deleting a name as its suite lands.
 *
 * Usage:
 *   node scripts/check-check-suites.mjs [--scripts <dir>] [--baseline <file>]
 *
 * Run from `pnpm check`, pre-commit, and CI.
 */
import { readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHECK_SCRIPT = /^check-[\w.-]+\.mjs$/;
const SUITE = /\.test\.tsx?$/;

function options(argv) {
  const options = {
    scripts: import.meta.dirname,
    baseline: join(import.meta.dirname, "check-check-suite-baseline.mjs"),
  };

  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--scripts") options.scripts = resolve(argv[(index += 1)]);
    else if (argv[index] === "--baseline") options.baseline = resolve(argv[(index += 1)]);
  }

  return options;
}

async function main() {
  const { scripts, baseline } = options(process.argv.slice(2));
  const { baseline: declared } = await import(pathToFileURL(baseline).href);

  const entries = readdirSync(scripts);
  const names = entries.filter((name) => CHECK_SCRIPT.test(name) && name !== basename(baseline));
  const suites = new Set(
    entries.filter((name) => SUITE.test(name)).map((name) => name.replace(SUITE, "")),
  );

  const missing = [];
  const exempt = [];

  for (const name of names) {
    const stem = basename(name, ".mjs");
    if (suites.has(stem)) continue;
    if (declared.includes(stem)) exempt.push(stem);
    else missing.push(stem);
  }

  const resolved = declared.filter((stem) => suites.has(stem));
  const absent = declared.filter((stem) => !names.includes(`${stem}.mjs`));

  if (missing.length > 0) {
    console.error(`Check scripts without a suite (${missing.length}):\n`);
    for (const stem of missing) console.error(`  ${stem}.mjs has no ${stem}.test.ts`);
    console.error(
      "\nA check script ships with a suite that drives it as a command over a fixture.",
    );
    process.exit(1);
  }

  console.log(`Check suites OK. ${exempt.length} pre-existing still without a suite:`);
  for (const stem of exempt) console.log(`  ${stem}.mjs`);
  for (const stem of resolved)
    console.log(`  ${stem} now has a suite; remove it from the baseline.`);
  for (const stem of absent)
    console.log(`  ${stem} names no check script; remove it from the baseline.`);
}

main();
