#!/usr/bin/env node
/**
 * Press-beat guard.
 *
 * A dip declared as a uniwind class — `active:scale-[0.98]` — is a one-frame
 * snap: the class resolves on a plain React Native component, and a plain
 * component runs no CSS transition, so the 120ms beat never plays. The beat
 * runs through `usePressFeedback` (src/shared/hooks/use-press-feedback.ts),
 * whose dip and wash are transition styles riding a Reanimated
 * `Animated.View` — the one spelling a press answers in.
 *
 * The defect ships green: every suite passes while the press snaps on
 * device, so this guard reads the tree instead of waiting for a test.
 *
 * Runs from `pnpm check` and pre-commit.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The defect's known copies, each named by the ticket that retires it. A
 * copy that outlives its ticket stays listed until its diff lands; the first
 * new file to carry the class fails, so the list only ever shrinks.
 */
const PENDING = new Map([
  ["src/features/designs/components/material-use-role-picker.tsx", "issue #165 retires it"],
]);

const SCANNED_FILE = /\.(?:ts|tsx)$/;

function* filesUnder(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) yield* filesUnder(full);
    else if (SCANNED_FILE.test(entry.name)) yield full;
  }
}

function main() {
  const hits = [];
  const pending = [];

  for (const file of filesUnder(join(ROOT, "src"))) {
    const lines = readFileSync(file, "utf8").split("\n");

    lines.forEach((line, index) => {
      const match = line.match(/active:scale-\S+/);
      if (!match) return;

      const path = relative(ROOT, file);
      if (PENDING.has(path)) {
        pending.push(`${path}:${index + 1}  ${match[0]}  (${PENDING.get(path)})`);
      } else {
        hits.push(`${path}:${index + 1}  ${match[0]}`);
      }
    });
  }

  for (const note of pending) console.log(`pending: ${note}`);
  const gone = [...PENDING.keys()].filter(
    (path) => !pending.some((note) => note.startsWith(`${path}:`)),
  );
  for (const path of gone) console.log(`listed copy gone; remove the PENDING row: ${path}`);

  if (hits.length > 0) {
    console.error(`\nPress-beat classes still on disk (${hits.length}):\n`);
    for (const hit of hits) console.error(`  ${hit}`);
    console.error(
      "\nA dip declared as a class snaps in one frame: a plain component runs no\nCSS transition. Declare the beat through usePressFeedback\n(src/shared/hooks/use-press-feedback.ts), or take the wash alone.",
    );
    process.exit(1);
  }

  console.log(
    `Press beat OK (${pending.length} listed cop${pending.length === 1 ? "y" : "ies"} pending).`,
  );
}

main();
