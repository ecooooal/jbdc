---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

When the ticket carries a `## Parent`, fetch the parent and read its `## Implementation Decisions`. Those decisions bind beside the ticket's steps: one that no criterion repeats is still required, and a step that contradicts one is a stop-and-report, not a choice. No parent, or a parent with no decisions section, changes nothing.

Capture the base at the start, before any commit that belongs to the ticket: `git rev-parse HEAD`, then comment it on the ticket as `Base: <sha>`. Pass that sha to "code-review" at the end; never let it infer the base from the branch.

Call the Skill tool with "tdd" at the reducer and records seams. If no seams are pre-agreed, name up to three in one line in your first response and proceed unless the user redirects.

Load the stack's manual alongside `tdd` — before writing, and again when a step enters territory no earlier step touched:

| The work touches | Load |
| --- | --- |
| motion, gestures, or a route transition | `expo-animation` |
| an acceptance criterion the ticket marks verifiable in the app | `docs/EXPO-COMMANDS.md` (§Device checks) |
| tokens, a new surface's styling, or a hardcoded colour | `expo-design-system` |
| fetch, cache, retries, or offline | `expo-data-fetching` |
| a table, query, or migration | `expo-sqlite` |

`uniwind` is the class-name manual: load it when a `className` decision has no sibling component to copy. `impeccable` stays user-invoked — on every ticket it pulls the design brain two ways.

State the ticket's `## Steps` (in the body or its agent brief), their commit boundaries, and any exception commit that a rename, generated files, steering, or a broken baseline needs in that same first response. Work one step at a time: commit a step before touching the next step's files.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

## Commits

Commit when a step is green, not when a test is green. The ticket's `## Steps` list is the commit list: up to four, inside out. No `## Steps` section in the body or its agent brief means stop and report — never invent boundaries at commit time. Inside a step the loop is unchanged: red, green, refactor, repeat, no commit.

A step is green when four things pass: the step's test files, every test file its diff touches, `pnpm typecheck && pnpm lint`, and — when the ticket lists criteria verifiable in the app — a run on the attached development build (`docs/EXPO-COMMANDS.md` §Device checks). Record each app criterion with the screen and label you saw; name anything the device cannot verify and why. Then commit once, `implement (#<n>): <the step's behaviour in one sentence>`, holding that step's tests, its code, and any prose the step describes — the comment, the glossary line, the ADR line, and the package's `index.ts` doc that states what the package owns.

Run `pnpm check` once, at the end of the ticket.

Four rules override the step boundary: generated files travel alone, a rename travels alone, steering and tooling config travels alone (`AGENTS.md`, `CLAUDE.md`, `.opencode/**`, `.agents/**`), and a broken baseline gets its own commit before the ticket. The pre-commit hook rejects a staged commit that mixes steering with anything else.

Never amend a pushed commit, never `rebase -i` to tidy, never commit red, and never leave the tree dirty across a review. Prose that arrives after its step is pushed waits for the repair commit.

Once done, call the Skill tool with "code-review" to review the work since `Base`. When the caller's brief reserves review and repair, stop at the green check and report instead.

The review closes its own findings: `code-review` posts a clean brief, or loads `dispatch-repair` to brief, dispatch, and re-review the delta. Do not re-edit the branch here after the review returns.
