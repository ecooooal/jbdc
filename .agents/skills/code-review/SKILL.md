---
name: code-review
description: "Review the changes since a fixed point (commit, branch, tag, or merge-base) along two axes: Standards (does the code follow this repo's documented coding standards?) and Spec (does the code match what the originating issue/spec asked for?). Runs both reviews in parallel sub-agents and reports them side by side. Use when the user wants to review a branch, a PR, work-in-progress changes, or asks to \"review since X\"."
---

Two-axis review of the diff between `HEAD` and a fixed point the user supplies:

- **Standards**: does the code conform to this repo's documented coding standards?
- **Spec**: does the code faithfully implement the originating issue / spec?

Both axes run as **parallel sub-agents** so they don't pollute each other's context, then this skill aggregates their findings. Start every sub-agent with a fresh context window.

The skill judges; it does not edit. A finding is closed by `dispatch-repair`, and the delta comes back here.

The issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

## Process

### 1. Pin the fixed point

Whatever the user said is the fixed point (a commit SHA, branch name, tag, `main`, `HEAD~5`, etc.). If they didn't specify one, ask for it.

Capture the diff command once: `git diff <fixed-point>...HEAD` (three-dot, so the comparison is against the merge-base). Also note the list of commits via `git log <fixed-point>..HEAD --oneline`.

Before going further, confirm the fixed point resolves (`git rev-parse <fixed-point>`) and the diff is non-empty. A bad ref or empty diff should fail here, not inside two parallel sub-agents.

If the range holds commits that do not carry the ticket ref — a user commit landing mid-ticket, say — name them in the commit list and tell both sub-agents to exclude their paths. The review covers the ticket's commits only.

### 2. Identify the spec source

Look for the originating spec, in this order:

1. Issue references in the commit messages (`#123`, `Closes #45`, GitLab `!67`, etc.), fetched via the workflow in the tracker doc.
2. A path the user passed as an argument.
3. A spec file under `docs/`, `specs/`, or `.scratch/` matching the branch name or feature.
4. If nothing is found, ask the user where the spec is. If they say there isn't one, the **Spec** sub-agent will skip and report "no spec available".

When the ticket carries a `## Parent`, fetch the parent too and read its `## Decisions` section (some parents title it `## Implementation Decisions`). Those decisions are spec beside the ticket: the implementer was given the same input, and the Spec axis checks the same contract. A decision no criterion repeats is still a requirement. Write the decisions to one file — `/tmp/opencode/<parent>-decisions.md` holds the verbatim text — and hand both axes the path: the same block pasted into two prompts pays its tokens twice and drifts the moment one paste is trimmed.

### 3. Identify the standards sources

Search the repo for every file that documents how code should be written. When `CODING_STANDARDS.md` or `CONTRIBUTING.md` exists, it must be on the list. `GLOSSARY.md` joins the list whenever the diff adds or renames a word the codebase names things with — a kind, status, role, table, or domain term — because the schema may only use vocabulary the glossary defines.

Sweep `docs/adr/` last: list every ADR whose subject the diff touches, and name the ones you ruled out. Pass the kept list to the Standards axis; a source opened but not checked is not a source.

On top of whatever the repo documents, the Standards axis always carries the **smell baseline** in [`smell-baseline.md`](smell-baseline.md) beside this file: a fixed set of Fowler code smells (_Refactoring_, ch.3) that applies even when a repo documents nothing. The repo overrides it, and each smell is a labelled judgement call, never a hard violation.

### 4. Spawn both sub-agents in parallel

Issue both sub-agent calls together, in the foreground, and aggregate the reports they return. When the two calls cannot be made at all — a subagent depth limit is structural, not transient — run both axes in-session and say so in one line. Any other failure to start gets one retry: a transient provider error does not justify changing mechanism.

**Neither reviewer runs the repo's checks.** The implementation agent already ran typecheck, lint, tests, the boundary check, and the frontend-state guard; CI repeats them on push. A reviewer that reruns them spends the review budget producing output it cannot act on. End both prompts with: "Do not run the repo's checks. Assume they pass; if the diff looks like it cannot compile, say so from reading it."

**Verify before calling a finding hard.** A finding that depends on runtime or native behaviour quotes the installed source line that proves it (`node_modules/<pkg>/android/...` or `node_modules/<pkg>/ios/...`); a finding about a value a parent `## Decisions` line names is checked against the current tree, because the slice may have moved since the decision. Otherwise it is a question, not a hard violation.

**Standards sub-agent prompt** should include:

- The full diff command and commit list.
- The ticket body, then the absolute path of the file holding the parent's `## Decisions` verbatim, with an instruction to read it in full before judging — a decision that mandates a pattern is the same **Conflict** the step rule names, so the axis cannot judge one it was not given.
- The list of standards-source files you found in step 3 (ADR sweep included), and the absolute path to `.agents/skills/code-review/smell-baseline.md` with an instruction to read it in full and apply it.
- The brief: "Report, per file/hunk where relevant, (a) every place the diff violates a documented standard: cite the standard (file + the rule); and (b) any baseline smell you spot: name it and quote the hunk. Distinguish hard violations from judgement calls: documented-standard breaches can be hard, but baseline smells are always judgement calls, and a documented repo standard overrides the baseline. Before calling a finding hard, check the ticket body you were given: a pattern the ticket's own step mandates is a **Conflict**, not a violation — name the step and the rule. Skip anything tooling enforces. Under 400 words. Do not invoke code-review or spawn additional agents: perform this review directly."

**Spec sub-agent prompt** should include:

- The diff command and commit list.
- The fetched contents of the spec, then the absolute path of the file holding the parent's `## Decisions` verbatim, with an instruction to read it in full and never summarise it: when a ticket says the decisions are "not copied here", a paraphrase is the axis's only copy of a binding literal, and that is how one disappears.
- `CODING_STANDARDS.md` and `DESIGN.md`, to resolve conflicts only: a criterion — or a parent `## Decisions` line — that a repo doc forbids or overrides is a **Conflict**, not a miss. Name the criterion, the doc, and the winner (repo docs win on imports; `DESIGN.md` wins on visual decisions). Do not report standards findings.
- The brief: "Report: (a) requirements the spec asked for that are missing or partial; (b) behaviour in the diff that wasn't asked for (scope creep); (c) requirements that look implemented but where the implementation looks wrong. For every repo-verifiable acceptance criterion, name the test or command that proves it, or mark it not met; do not accept the implementer's claim without evidence. Quote the spec line for each finding. Under 400 words. Do not invoke code-review or spawn additional agents: perform this review directly."

If the spec is missing, skip the Spec sub-agent and note this in the final report.

### 5. Aggregate, then close the findings

Present the two reports under `## Standards` and `## Spec` headings, verbatim or lightly cleaned. Do **not** merge or rerank findings, because the two axes are deliberately separate (see _Why two axes_).

End with a one-line summary: total findings per axis, and the worst issue _within each axis_ (if any). Don't pick a single winner across axes: that's the reranking the separation exists to prevent.

State the reviewed SHA (`git rev-parse HEAD`) in the aggregate, so step 6 has the reference it compares against.

Open the aggregate with the range the review covered, so a wrong fixed point is visible rather than silent: `Range: <sha>..<HEAD> — <n> commits — #<refs>`. Use short SHAs, the count from `git rev-list --count <fixed-point>..HEAD`, and the distinct ticket refs found in the commit messages.

Then take exactly one path:

- **No `Fix` items** — write the one-line brief to `/tmp/opencode/repair-<n>.md` and post it anyway: `Reviewed at <sha> — no Fix items`. Then return. No dispatch, no delta. The comment is mandatory: it is the only record that the merge followed a review.
- **`Fix` items** — call the Skill tool with "dispatch-repair". It turns the findings into one brief; in the orchestrator flow it runs in this session, so you own the dispositions, the posting, and the dispatch, while the skill owns the brief's format and the one-round rule. Pass the model the caller named for this ticket, if any; otherwise `dispatch-repair` inherits the session's.

A **Conflict** — a finding against a pattern the ticket's own text mandates — is recorded with the step it names and the rule it cites, and escalated to the caller in the aggregate. It is never a silent `Fix`, and it never holds the merge on its own.

Before writing a `Fix` that asks for an export, an import shape, or a file location, check it against the repo's machine-checked contract: the `scripts/check-*.mjs` its `check` script runs. A Fix the check would reject is a **Conflict**, not a repair row — a parent decision and the entry-export check disagreeing resolves in the check's favour until the consumer exists.

The clean path posts the same way `dispatch-repair` does — `--body-file`, never `--body` — and, without tracker write access or a ticket to comment on, keeps the file and returns its path.

### 6. Re-review only the delta

After the repair returns, do not repeat both axes. Re-run the Standards axis on every delta — a repair writes new code, and the smells belong to this axis — against `git diff <reviewed-sha>..HEAD`, with the same standards sources but a delta-sized brief. Re-run the Spec axis only when it reported a **hard** violation; a repair that moves no acceptance criterion gives it nothing new to judge. Cosmetic findings are `Skip`: not re-reviewed and not repaired.

Two review rounds is the normal ceiling: the first review, then the delta. More rounds signal that the first review's brief was too vague, not that the diff needs more reviewers. A still-broken Fix marks the ticket stalled: report it, and a plain still-broken Fix never earns another brief.

The exception is a **regression**: a documented violation the delta review attributes to the repair's own hunks. A regression holds the merge and earns one second repair scoped to the violating hunks; the one-round limit counts briefs per review, not defects. When the regression needs a design decision instead of a repair, hold the branch and report.

## Why two axes

A change can pass one axis and fail the other:

- Code that follows every standard but implements the wrong thing → **Standards pass, Spec fail.**
- Code that does exactly what the issue asked but breaks the project's conventions → **Spec pass, Standards fail.**

Reporting them separately stops one axis from masking the other.
