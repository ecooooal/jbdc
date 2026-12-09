import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const GUARD = join(process.cwd(), "scripts", "check-check-suites.mjs");

let directory: string;
let baseline: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "jbdc-check-suites-"));
  baseline = join(directory, "baseline.mjs");
  writeBaseline([]);
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** The baseline module the guard imports, shaped like the repo's own. */
function writeBaseline(names: string[]) {
  writeFileSync(baseline, `export const baseline = ${JSON.stringify(names)};\n`);
}

function checkScript(stem: string) {
  writeFileSync(join(directory, `${stem}.mjs`), "#!/usr/bin/env node\n");
}

function suite(stem: string) {
  writeFileSync(join(directory, `${stem}.test.ts`), "// suite\n");
}

/** The guard as the check run drives it: `node scripts/check-check-suites.mjs …`. */
function runGuard() {
  return spawnSync(process.execPath, [GUARD, "--scripts", directory, "--baseline", baseline], {
    encoding: "utf8",
  });
}

describe("check-suite guard", () => {
  it("fails on a check script with no suite beside it", () => {
    checkScript("check-thing");

    const result = runGuard();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("check-thing.mjs has no check-thing.test.ts");
  });

  it("passes when the suite sits beside the check script", () => {
    checkScript("check-thing");
    suite("check-thing");

    const result = runGuard();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Check suites OK.");
  });

  it("tolerates a baselined check script", () => {
    checkScript("check-old");
    writeBaseline(["check-old"]);

    const result = runGuard();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("1 pre-existing still without a suite");
  });

  it("names a baselined check script whose suite has landed", () => {
    checkScript("check-old");
    suite("check-old");
    writeBaseline(["check-old"]);

    const result = runGuard();

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("remove it from the baseline");
  });
});
