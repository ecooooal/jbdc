/**
 * The frozen held-out split: the ten record names fixed before any prompt
 * tuning, each pinned by the SHA-256 of its canonical stored-Transcript JSON
 * (`canonicalTranscriptJson` in `evaluation.ts`). This manifest is the freeze
 * record (#180): a record whose transcript changes no longer matches its
 * pin, and `validateHeldOutSplit` says so. The hashing itself is injected —
 * the harness stays driver-free, and a suite hashes with `node:crypto` while
 * a device adapter would hash with `expo-crypto`.
 */

import { canonicalTranscriptJson, type EvaluationRecord } from "./evaluation";

/** One frozen held-out record: its corpus name and its Transcript JSON's SHA-256. */
export type HeldOutSplitEntry = {
  name: string;
  sha256: string;
};

/** The split manifest: exactly the ten frozen entries, in name order. */
export type HeldOutSplitManifest = {
  records: HeldOutSplitEntry[];
};

/** How many records the held-out split freezes. */
export const HELD_OUT_SPLIT_SIZE = 10;

/**
 * The frozen split of #180: ten held-out records, pinned before tuning.
 * The hashes are the SHA-256 of each record's canonical Transcript JSON;
 * `validateHeldOutSplit` over the stored records is their check.
 */
export const HELD_OUT_SPLIT: HeldOutSplitManifest = {
  records: [
    {
      name: "corpus-001",
      sha256: "07f841c6ef1343725d9d955cb6384c2ceb2b42381d8c61c8c122b0cea6ffec2a",
    },
    {
      name: "corpus-002",
      sha256: "142f3609237854feee262b83ecdd5e8593d29ba237d084d5e50dbe9c50bb359e",
    },
    {
      name: "corpus-003",
      sha256: "1b40f1d3cffb72d4779db8443536f29d01a2f87f92a6f08195d49964cb185f8f",
    },
    {
      name: "corpus-004",
      sha256: "6a9a2f3cee8cd9cd1eb09aa92ec3c2dfac2e0252389da24ce046e3c37ba80480",
    },
    {
      name: "corpus-005",
      sha256: "4b73d5e7c3f7c1f9109b51ef9a02119156d260815fab9b9a487665942ae749c2",
    },
    {
      name: "corpus-006",
      sha256: "abb874bcc34199fabb8660a77eaadf234fbf6d422ffde623f4fd9cc7eb4874ae",
    },
    {
      name: "corpus-007",
      sha256: "39b66a22711b7f3938ce2808e26d9d9190a9ead63f76b18d7c6b32820a0cf409",
    },
    {
      name: "corpus-008",
      sha256: "7aedc06414db42e3a86430b1dcdb49212966b07f478b18de20320c523073dcdb",
    },
    {
      name: "corpus-009",
      sha256: "503cba117e508e56adf69d0eebc9ce816f2df150a5cc358abd0915fb413909a2",
    },
    {
      name: "corpus-010",
      sha256: "b697e39f946c3d1e14025b53ea0f8565f872dfaa2580227e01af8449c587a794",
    },
  ],
};

const SHA256_HEX = /^[0-9a-f]{64}$/;

/**
 * Validates a split manifest against the stored records: exactly ten
 * entries, unique names, each naming a stored record whose canonical
 * Transcript JSON hashes to the pinned value. Answers every violation as
 * one sentence; an empty list is a manifest that still freezes the records
 * it names.
 */
export function validateHeldOutSplit(
  manifest: HeldOutSplitManifest,
  records: readonly EvaluationRecord[],
  sha256: (canonicalJson: string) => string,
): string[] {
  const violations: string[] = [];
  const byName = new Map(records.map((record) => [record.name, record]));
  const seen = new Set<string>();

  if (manifest.records.length !== HELD_OUT_SPLIT_SIZE) {
    violations.push(
      `The held-out split holds ${manifest.records.length} records; it freezes ${HELD_OUT_SPLIT_SIZE}.`,
    );
  }

  for (const entry of manifest.records) {
    if (seen.has(entry.name)) {
      violations.push(`${entry.name} is frozen twice.`);
      continue;
    }
    seen.add(entry.name);

    if (!SHA256_HEX.test(entry.sha256)) {
      violations.push(`${entry.name}'s pin is not a SHA-256 hex digest.`);
      continue;
    }

    const record = byName.get(entry.name);
    if (!record) {
      violations.push(`${entry.name} names no stored record.`);
      continue;
    }

    if (sha256(canonicalTranscriptJson(record.transcript)) !== entry.sha256) {
      violations.push(`${entry.name}'s Transcript no longer matches its frozen pin.`);
    }
  }

  return violations;
}

/** The manifest's names as the set an evaluation context scores as held out. */
export function heldOutNames(manifest: HeldOutSplitManifest): ReadonlySet<string> {
  return new Set(manifest.records.map((entry) => entry.name));
}
