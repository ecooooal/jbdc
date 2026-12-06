---
name: dispatch-repair
description: "Turn a code review's findings into one repair brief, post it to the ticket, and dispatch a repairer to execute it. Use when a review returned Fix items that need a brief, a dispatch, or both."
---

# Dispatch Repair

A review returned findings. Turn them into one brief, put it on the ticket, and dispatch exactly one repair subagent. This skill does not implement the ticket and does not judge the result: `code-review` §6 re-reviews the delta.

## 1. Sort the findings

Every finding gets exactly one disposition:

| Disposition | When | Effect |
| --- | --- | --- |
| Fix | Real, in scope, and the brief can name the shape the code should take | a repair item |
| Skip | Cosmetic; not re-reviewed | recorded, not repaired |
| Reject | The finding is wrong | recorded with why |
| Split | Real but out of scope | a new ticket, not this branch |

Rules:

- **Fix items: six maximum.** More means the ticket was too coarse: split the ticket, do not lengthen the brief.
- **Each Fix row names the shape, not only the file.** "Read `view.stage`" comes back as `view.stage ?? state.kind`. Name the value whose fallback is dead, so the repairer deletes it instead of keeping it as a guard.
- **A Fix that changes prose quotes the replacement sentence.** "Correct the count" comes back as a sentence that is still false about what it counts. Quote the sentence to write; when the brief cannot supply it, say so there, and the repairer proposes one in its report instead of writing it into the diff.
- **An appearance Fix names its surface.** A row that changes the ink on a row with a background or selection fill names the fill token and the `DESIGN.md` pairing it will sit on. No pairing exists: Split to a design ticket, never a Fix.
- One sentence per cell, and no `|` inside a cell.
- A Fix that would change an acceptance criterion is a Split or a stop, never a silent repair.

Done when every finding has one row.

## 2. Write the brief

Write `/tmp/opencode/repair-<n>.md`:

```
## Repair brief — #<n>

Reviewed at `<head>` · base `<sha>` · model `<model>`

### Fix

| # | Item | Source |
| --- | --- | --- |
| 1 | <what to do, and the shape the code should take> | Standards `<file:line>` |
| 2 | <...> | Spec AC <n> |

### Not fixing

| Item | Disposition | Reason |
| --- | --- | --- |
| <item> | Skip | Cosmetic; not re-reviewed. |
| <item> | Reject | <why the finding is wrong>. |
| <item> | Split | Real, out of scope → new ticket. |

### Rules

- Fix items only, in order. Anything else: report it, do not change it.
- One `review (#<n>)` commit for the ticket; prose rides in it.
- Report back: the SHA range, and any item you could not complete.
```

`<head>` is the pasted output of `git rev-parse HEAD`, never a SHA typed from memory. `<model>` is the model the caller names for this ticket; drop the line when none was named.

## 3. Post it

```
gh issue comment <n> --body-file /tmp/opencode/repair-<n>.md
```

Never `--body`: apostrophes and backticks break the shell string. The comment is the record and the repairer's input. When the seat has no tracker write access, keep the file and return its path instead.

Done when the comment exists, or the path is reported.

## 4. Dispatch one repairer

Dispatch the repair agent this repo defines (`ticket-repairer`), on the model the caller named, else the session's. Prompt, nothing else:

```
#<n>. worktree <path>, branch <branch>, base <sha>, reviewed head <head>. Brief: <comment or path>.
```

The agent file carries the procedure. Do not paste the brief or a skill into the prompt.

A subagent that fails to start gets one retry. When the seat cannot spawn a subagent at all — a depth limit or a permission is structural, not transient — execute the brief in this session under the same rules: Fix items only, one `review (#<n>)` commit, then report. Say which path you took.

Done when the repairer returns a SHA range, or your own repair commit exists.

## 5. Return the result

Report the brief location, the reviewed head, the repaired SHA range, and any item the repairer could not complete. `code-review` §6 owns the delta re-review; do not start it here.

Never push, merge, close the ticket, edit its body or labels, or widen a Fix into adjacent work. A second brief is allowed only as the regression brief `code-review` §6 defines, scoped to the violating hunks. A finding outside the brief is a residual for the caller.
