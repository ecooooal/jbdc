import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const GUARD = join(process.cwd(), "scripts", "check-speech-boundary.mjs");

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "jbdc-speech-boundary-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** The guard as the check run drives it: `node scripts/check-speech-boundary.mjs [dir]`. */
function runGuard(target?: string) {
  return spawnSync(process.execPath, target ? [GUARD, target] : [GUARD], { encoding: "utf8" });
}

/** A speech-package file on disk, in the directory the guard walks. */
function speechFile(name: string, source: string) {
  writeFileSync(join(directory, name), source);
}

describe("speech boundary guard", () => {
  it("fails on a speech import of the extraction package", () => {
    speechFile("extraction.ts", 'import { runDeterministicPass } from "@/features/extraction";\n');

    const result = runGuard(directory);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "imports the extraction package; only the Transcript crosses from speech",
    );
  });

  it("fails on a speech import of the LLM runtime", () => {
    speechFile("llama.ts", 'import { loadModel } from "llama.rn";\n');

    const result = runGuard(directory);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "imports the LLM runtime (llama.rn); the extraction package owns it",
    );
  });

  it("fails on a speech import of FieldDef", () => {
    speechFile("field-def.ts", 'import type { FieldDef } from "@/features/designs";\n');

    const result = runGuard(directory);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "imports FieldDef; the field contract belongs to the extraction package",
    );
  });

  it("passes on the current tree", () => {
    const result = runGuard();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Speech boundaries OK.");
  });
});
