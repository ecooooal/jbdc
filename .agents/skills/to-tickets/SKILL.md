---
name: to-tickets
description: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its blocking edges, published to the configured tracker (edges as text in one file per ticket locally, or native blocking links on a real tracker).
disable-model-invocation: true
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

The issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- One screen per ticket: count the screens the "What to build" paragraph names. Two screens is two tickets
- Name the steps: up to four commits, inside out, each one green on its own. A ticket that cannot name its steps is not a ticket yet — split it. The review repair is one commit per ticket and does not count against the four. A step that only edits prose is not a step: it rides in the step it describes
- Decisions are inherited, not copied: a child ticket references its `## Parent`, and every `## Implementation Decisions` line in the parent that bears on the ticket binds it beside its own criteria
- One parent decision line belongs to one child: a decision that names a symbol lands as a step in exactly one ticket; another child that depends on it inherits it and builds on it rather than restating it as a step
- Deleting a type, class, or helper is a contract change: list its callers. A caller owned by another ticket merges the two tickets, or the deletion moves to the later one
- Any prefactoring should be done first

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first
- **What it delivers**: the end-to-end behaviour this ticket makes work
- **Steps**: the commits it names

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it?
- Should any tickets be merged or split further?
- Does this ticket honour every parent decision that bears on it?
- Does every step's count — files, symbols, assertions — match the tree?
- Can the user point at each acceptance criterion? If not, it needs rewriting before publishing.

Iterate until the user approves the breakdown.

### 5. Publish the tickets to the configured tracker

Publish the approved tickets. **How** depends on the tracker `/setup-matt-pocock-skills` configured; the tickets are the same either way, only the shape of the blocking edges changes:

- **Local files** → write one file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` in dependency order (blockers first). Each file's "Blocked by" lists the numbers/titles it depends on. Use the per-ticket file template below: one ticket per file, never a single combined file.
- **A real issue tracker (GitHub, Linear, …)** → publish one issue per ticket in dependency order (blockers first) so each ticket's blocking edges can reference real identifiers. Use the platform's native blocking relationship where it has one; otherwise set each ticket's "Blocked by" to the blocking issues. If the source was an existing issue, make each ticket its sub-issue (tracker doc's operation). Apply the `ready-for-agent` triage label unless instructed otherwise; the tickets are agent-grabbable by construction.

Work the **frontier**: any ticket whose blockers are all done. For a purely linear chain that means top to bottom.

Do NOT close or modify any parent issue.

<acceptance-criteria>

## Writing the acceptance criteria

A criterion is one claim the reader can picture. Two rules catch almost every failure:

- **One sentence, 15 words or fewer, no second "and".** A second "and" is a second criterion.
- **Read it aloud and point at something.** If the reader cannot point at a screen, an action, or a test that goes red, it is not a criterion.

Every claim has one home, and only the first is a criterion:

- **Acceptance criteria** — what is true when the work is done.
- **Decisions** — the constraint behind it: the ban, the rule, the reason. Written for the implementer.
- **Done when** — the repo-wide gates every ticket passes, plus any check specific to this one.

A ticket for tests or internal shape has no screen to point at. Name who the work is for, then let the deliverable's own behaviour be the criterion. Do not invent a screen to fill the section.

</acceptance-criteria>

<local-ticket-template>

# <NN>: <Ticket title>

**What to build:** the end-to-end behaviour this ticket makes work, from the user's perspective, not a layer-by-layer implementation list.

**Parent:** the spec this ticket came from, required when there is one. Its `## Implementation Decisions` bind this ticket; do not copy them here.

**Blocked by:** the numbers/titles of the tickets that gate this one, or "None (can start immediately)".

**Steps:** the commits, inside out, each passing on its own. One line per step: what it changes, and the seam the test drives — the entry point it calls, not the file it lives in. A test named only by its file leaves the implementer free to prove the wrong layer.

**Status:** ready-for-agent

**Acceptance criteria:**

- [ ] Acceptance criterion 1
- [ ] Acceptance criterion 2

**Done when:**

- [ ] Gate 1

</local-ticket-template>

<issue-template>

## Parent

Required when the source is a spec: the parent issue. Its `## Implementation Decisions` bind this ticket beside its own criteria. Reference the parent; do not copy the decisions here.

## What to build

The end-to-end behaviour this ticket makes work, from the user's perspective, not layer-by-layer implementation.

## Steps

The commits, inside out, each passing on its own. One line per step: what it changes, and the seam the test drives — the entry point it calls, not the file it lives in. A test named only by its file leaves the implementer free to prove the wrong layer. One step is a valid answer.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2

## Done when

- [ ] Gate 1

## Blocked by

- A reference to each blocking ticket, or "None (can start immediately)". Omit this section when blockers were set as native edges.

</issue-template>

In either form, avoid specific file paths or code snippets: they go stale fast. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.
