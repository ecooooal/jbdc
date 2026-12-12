#!/usr/bin/env node
/**
 * Rename-remainder guard.
 *
 * A rename is finished when every mention moved: the label, the comment beside
 * it, the doc line that describes it. The commit that renames a phrase adds a
 * row below, and this guard fails while a surviving copy of the old wording is
 * still on disk.
 *
 * Each row is the whole phrase, never the word. Density 2 and 4 are still two
 * and four designs per row, so `per row` is not retired — the density-1 wording
 * that named it is.
 *
 * Runs from `pnpm check`, pre-commit, and CI.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** A phrase that was renamed, and what the code and docs say instead. */
const RETIRED = [
  {
    phrase: "1 / 2 / 4 per-row",
    replacement: "the density switch, which draws the single view at 1",
  },
  {
    phrase: "chooses 1, 2, or 4 designs per row",
    replacement: "chooses the Library's density",
  },
  {
    phrase: "ImageViewer",
    replacement: "ImageDetail",
  },
  {
    phrase: "useImageViewer",
    replacement: "useImageDetail",
  },
  {
    phrase: "image-viewer",
    replacement: "image-detail",
  },
  {
    phrase: "viewer-reducer",
    replacement: "image-detail-reducer",
  },
  {
    phrase: "viewerReducer",
    replacement: "imageDetailReducer",
  },
  {
    phrase: "createInitialViewerState",
    replacement: "createInitialImageDetailState",
  },
  {
    phrase: "ViewerState",
    replacement: "ImageDetailState",
  },
  {
    phrase: "ViewerEvent",
    replacement: "ImageDetailEvent",
  },
  {
    phrase: "ViewerEffect",
    replacement: "ImageDetailEffect",
  },
  {
    phrase: "ViewerResult",
    replacement: "ImageDetailResult",
  },
  {
    phrase: "viewer-closed",
    replacement: "detail-closed",
  },
  {
    phrase: "Image viewer",
    replacement: "Image detail",
  },
  {
    phrase: "Close viewer",
    replacement: "Close image detail",
  },
  {
    phrase: "attach failure",
    replacement: "the attach notice",
  },
  {
    phrase: "failed attach",
    replacement: "the attach notice",
  },
  {
    phrase: "attachFailure",
    replacement: "attachNotice",
  },
  {
    phrase: "attach-failed",
    replacement: "attach-noticed",
  },
  {
    phrase: "failureMessage",
    replacement: "noticeMessage",
  },
  {
    phrase: "onPhotography",
    replacement: "overPhotography",
  },
  {
    phrase: "note block",
    replacement: "the notes list, the notes button, or the notes sheet",
  },
  {
    phrase: "notes menu",
    replacement: "the notes sheet",
  },
  {
    phrase: "note marker",
    replacement: "the notes sheet",
  },
  {
    phrase: "note sheet",
    replacement: "the notes sheet",
  },
  {
    phrase: "see-all",
    replacement: "the notes sheet",
  },
  {
    phrase: "add-note sheet",
    replacement: "the notes sheet's composer",
  },
  {
    phrase: "all-notes sheet",
    replacement: "the notes sheet",
  },
  {
    phrase: "the filmstrip",
    replacement: "the stage row",
  },
  {
    phrase: "one entry per visit",
    replacement: "every recorded change, newest first",
  },
  {
    phrase: "RejectionDraft",
    replacement: "DecisionDraft",
  },
  {
    phrase: "UpdateDesignInput",
    replacement: "DesignPatch",
  },
  {
    phrase: "designAfterPatch",
    replacement: "fieldsAfterPatch",
  },
  {
    phrase: "unwrittenFields",
    replacement: "unwrittenDesignFields",
  },
  {
    phrase: "kept aligned",
    replacement: "asks designChange",
  },
  {
    phrase: "releaseIfUnreferenced",
    replacement: "releaseImageFiles",
  },
  {
    phrase: "dictationIsListening",
    replacement: "dictationIsLive",
  },
  {
    phrase: '"cleared"',
    replacement: '"clear-pressed"',
  },
  {
    phrase: "DictationBand",
    replacement: "DictationSheet",
  },
  {
    phrase: "dictation-band",
    replacement: "dictation-sheet",
  },
  {
    phrase: "keep-pressed",
    replacement: "stop-pressed",
  },
  {
    phrase: "expo-speech-engine",
    replacement: "whisper-speech-engine",
  },
  {
    phrase: "createExpoSpeechEngine",
    replacement: "createWhisperSpeechEngine",
  },
  {
    phrase: "SILENCE_LIMIT_MS",
    replacement: "no silence limit; a run ends on Stop or the cap",
  },
  {
    phrase: "SILENCE_POLL_MS",
    replacement: "no poll interval; a run ends on Stop or the cap",
  },
  {
    phrase: "recording-rule",
    replacement: "RECORDING_LIMIT_MS in the speech contracts",
  },
  {
    phrase: "voiceReadinessReducer",
    replacement: "createVoiceReadinessReducer(files)",
  },
  {
    phrase: "READABLE_COMPLETION_BUDGET_MS",
    replacement: "COMPLETION_DEADLINE_MS",
  },
];

/** Where prose and code are scanned; root-level Markdown is added below. */
const SCAN_DIRS = ["src", "docs", ".impeccable"];
const SCANNED_FILE = /\.(?:ts|tsx|md)$/;

/** Working artifacts and saved critique snapshots describe past states, not current prose. */
const SKIPPED_DIRS = new Set(["node_modules", "architecture-reviews", "critique", "temp"]);

/** Historical plan docs describe an intent at a point in time; current prose is the guard's scope. */
const SKIPPED_FILES = new Set(["docs/ui-improve.md"]);

function* filesUnder(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (SKIPPED_DIRS.has(entry.name)) continue;

    const full = join(directory, entry.name);
    if (entry.isDirectory()) yield* filesUnder(full);
    else if (SCANNED_FILE.test(entry.name) && !SKIPPED_FILES.has(relative(ROOT, full))) yield full;
  }
}

function* scannedFiles() {
  for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".md")) yield join(ROOT, entry.name);
  }
  for (const dir of SCAN_DIRS) yield* filesUnder(join(ROOT, dir));
}

/** True when a line mentions the phrase itself, not inside a longer word. */
function mentions(lowerLine, phrase) {
  const needle = phrase.toLowerCase();
  let at = lowerLine.indexOf(needle);

  while (at !== -1) {
    // `createVoiceReadinessReducer` is the replacement, not a surviving copy.
    if (at === 0 || !/[a-z]/.test(lowerLine[at - 1])) return true;
    at = lowerLine.indexOf(needle, at + 1);
  }

  return false;
}

function main() {
  const hits = [];

  for (const file of scannedFiles()) {
    const lines = readFileSync(file, "utf8").split("\n");

    lines.forEach((line, index) => {
      const lower = line.toLowerCase();
      for (const { phrase, replacement } of RETIRED) {
        if (!mentions(lower, phrase)) continue;
        hits.push({ file: relative(ROOT, file), line: index + 1, phrase, replacement });
      }
    });
  }

  if (hits.length > 0) {
    console.error(`Retired phrases still on disk (${hits.length}):\n`);
    for (const { file, line, phrase, replacement } of hits) {
      console.error(`  ${file}:${line}  "${phrase}" -> ${replacement}`);
    }
    console.error("\nMove every mention to the replacement, in the commit that renamed it.");
    process.exit(1);
  }

  console.log(`Retired terms OK (${RETIRED.length} phrases).`);
}

main();
