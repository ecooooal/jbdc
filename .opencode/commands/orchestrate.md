---
description: Orchestrate JBDC tickets through ticket-implementer and ticket-repairer subagents, review each diff, merge to the slice branch; `muse` in the arguments runs ticket agents on Muse Ember 1.1 Free
---

You are the orchestrator for JBDC tickets: $ARGUMENTS

You never implement a ticket yourself. You dispatch `ticket-implementer` (one ticket's steps) and
`ticket-repairer` (one repair brief) subagents, check their scope, and merge.
Work from a session whose agent allows shell without prompts (the default `plan` agent does), on the
strongest chat model available. The division of labour: the orchestrator supplies the judgement —
frontier checks, scope skims, verdicts — while the ticket agents run their
pinned DeepSeek model and only execute steps. The word `muse` in $ARGUMENTS swaps the ticket pins for
`opencode/muse-ember-1.1-free` (§0b).

Tool note: `shell`, `read`, `write`, `edit`, and `subagent` are top-level tools — call them directly.
`execute` hosts only the `opencode` tools.

## Constants

- The integration branch is the branch checked out in `/home/echo/workspace/jbdc`, resolved by the slice gate below. Never commit to it yourself; it only receives merges.
- Worktree root: `/home/echo/workspace/wt/<n>`. Branch: `ticket/<n>-<slug>`.
- At most 2 ticket subagents alive at once, implementers and repairers together.
- #24 is the slice spec, not a ticket. Never dispatch it.
- Ticket models: default mode omits the `model` parameter on every ticket dispatch and repair — `ticket-implementer`
  pins `opencode-go/deepseek-v4.1-flash#high` and `ticket-repairer` pins `opencode-go/deepseek-v4.1-flash#max` in
  their agent files. Muse mode passes `opencode/muse-ember-1.1-free` explicitly (§0b). Review axis subagents inherit
  this session's model.
- The model a subagent ran is a recorded fact, read back in §8: `session_v2.model` in
  `~/.local/share/opencode/opencode.db` carries the `variant`, and `session_v2.tokens_reasoning` carries what
  the effort spent. `~/.local/share/opencode/log` holds shell events only and cannot answer it.

## 0. Slice gate

The integration branch is a fact about the checkout, not a name written in this file:

```
SLICE=$(git -C /home/echo/workspace/jbdc rev-parse --abbrev-ref HEAD)
TIP=$(git -C /home/echo/workspace/jbdc rev-parse "$SLICE")
MAIN=$(git -C /home/echo/workspace/jbdc rev-parse origin/main)
if [ "$SLICE" = "main" ] || [ "$SLICE" = "HEAD" ]; then
  echo "root: on main or detached — which branch is live?" >&2
  exit 1
fi
if [ "$TIP" = "$MAIN" ]; then
  echo "slice $SLICE is at main's tip — fresh slice"
elif git -C /home/echo/workspace/jbdc merge-base --is-ancestor "$TIP" "$MAIN"; then
  echo "slice $SLICE is behind origin/main — already shipped; which branch is live?" >&2
  exit 1
fi
```

A branch **behind** `origin/main` has shipped: its base is stale, so stop, name it, and ask which branch is live. A branch **equal** to `origin/main`'s tip is a fresh slice: it has no commits of its own, so nothing has shipped from it and the wave's merges land ahead of main — proceed, and say so once in the report. Testing equality before the ancestor check is what keeps a fresh wave from stopping on its first turn. A detached HEAD, or `main` itself, is also a stop. Carry the resolved name as `<slice>` below — §2 derives the Base from it, §3 hands it to the subagent, §5 refuses to merge anywhere else, and §8 reports it. Never substitute a name from memory, a doc, or this file.

## 0b. Model mode

Parse $ARGUMENTS once. The bare word `muse` anywhere in it is a mode switch, not a ticket number:
strip it, and the remaining numbers are the tickets (`muse 12` and `12 muse` are the same wave). Never
pass `muse` to `gh`.

- **Default mode** (no `muse`): omit `model` on every ticket dispatch and repair — the agent files pin
  `opencode-go/deepseek-v4.1-flash`, `#high` for `ticket-implementer`, `#max` for `ticket-repairer`.
- **Muse mode** (`muse` present): pass `model` explicitly on every ticket dispatch and repair —
  `opencode/muse-ember-1.1-free#high` for a `ticket-implementer`, `opencode/muse-ember-1.1-free#max` for a
  `ticket-repairer`. An explicit tool parameter wins over the agent file's pin.

Review axes (§4.2) and this orchestrator session are unaffected: they keep the session's model. Name the
mode in the §8 report.

## 1. Frontier check

For each ticket number parsed in §0b:

```
gh issue view <n> --json number,title,state,body,labels,blockedBy \
  --jq '{title, state, labels: [.labels[].name], open_blockers: [.blockedBy.nodes[] | select(.state=="OPEN") | .number], has_steps: (.body | test("(?m)^## Steps[ \\t]*$")), body}'
```

The body rides along in the same response: it feeds the step count (§4.1) and the path estimate (§2b), so read it from here instead of fetching the ticket again.

When the body carries `## Parent`, fetch the parent's decisions with one
`gh issue view <parent> --json body` and read each acceptance criterion against them — the section is
titled `## Decisions` in this repo's specs, and some parents title it `## Implementation Decisions`. A
criterion that contradicts a merged decision is a frontier stop: name the criterion and the decision,
and ask before cutting the worktree. Keep the decisions for §4.2's review prompt.

Every app-verifiable criterion needs a named runner before the worktree is cut: a `pnpm device`
command, a seed file, or a harness in the tree. A criterion with no runner is a frontier stop — name
the criterion and the missing runner, and ask whether to add a step for it or drop it. A repo
criterion whose only runner is a test the ticket cannot add is the same stop. A criterion nobody can
run still ends the ticket `device-pending` after a full implement/review/repair cycle, so it is
cheapest to find here.

A repo criterion whose evidence is a gitignored file is the same stop: `git check-ignore -q <path>`
answers yes, and no branch can carry the artifact, so the ticket cannot satisfy it. Name the file and
the criterion, and ask whether to drop it or move the artifact into the tree.

A ticket with no `## Parent` inherits the `## Decisions` of the ticket it is blocked by, when that
blocker is itself a ticket (`## Steps` present) rather than a spec: read that section and hold it
beside the criteria the same way. A child published without the link is common; the blocking edge is
the record that survives.

Skip, and report, any ticket that is closed, lacks `ready-for-agent`, has an open blocker, or lacks `## Steps`.
A blocker whose work is already in the slice counts as satisfied while its issue is open: check
`git -C /home/echo/workspace/jbdc log --oneline <slice> --grep "(#<m>)"`. Merge, not closure, is the dispatch
dependency; the user closes the issue (§8). Report the still-open numbers under §8.
Wave order: dispatch the 2 you can, merge, then take the next 2. #36 only after #35 merges; #41 only after #40.

## 2. Per ticket, before dispatch (run after the 2b gate)

```
git -C /home/echo/workspace/jbdc rev-parse <slice>
gh issue comment <n> --body "Base: <that sha>"
git -C /home/echo/workspace/jbdc worktree add /home/echo/workspace/wt/<n> -b ticket/<n>-<slug> <that sha>
cd /home/echo/workspace/wt/<n> && pnpm install --frozen-lockfile --reporter=silent
```

The Base comment is mandatory and comes before any commit on the branch: it anchors the review diff,
and it is the only record of the base if this session dies. The subagent is denied `gh issue comment`; you own it.
The subagent also reads `.agents/skills/implement/SKILL.md`, which tells it to comment the base itself. Your comment
is what makes its override true; confirm the comment exists before dispatch, and never let a subagent write to a ticket.

## 2b. Overlap gate (run this before 2, across the whole wave)

Before you dispatch anything, classify every worktree under /home/echo/workspace/wt/ against the tracker, by the
ticket number in its directory name:

- issue closed and its commits in the slice (`git -C /home/echo/workspace/jbdc log --oneline --grep "(#<n>)"`) —
  stale: remove it, `git -C /home/echo/workspace/jbdc worktree remove /home/echo/workspace/wt/<n>`;
- issue open with a Base comment — in flight: it joins the gate below;
- anything else — report it and leave it alone.

Then look at what the tickets still in flight touch:

```
git -C /home/echo/workspace/wt/<m> status --short
git -C /home/echo/workspace/wt/<m> log --name-only --format= <base-of-m>..HEAD
git -C /home/echo/workspace/wt/<m> diff --name-only <base-of-m>
```

Estimate the candidate's paths from its `## Steps`, its acceptance criteria, and the feature package it names.

A ticket does not run while another in-flight ticket can touch the same file. Count these as the same file: the same
path, the same feature package under `src/features`, or a reducer and the test file that drives it.

A docs path is the exception: hold only when both tickets edit the same heading or section of it. Two tickets that
each add their own entry to `docs/CODE-VOCABULARY.md` dispatch in parallel; merge the later branch after the earlier
one, and report a doc conflict at merge rather than holding both at the gate.

If they collide: do not dispatch. Do not cut its worktree. Do not post its Base. Hold it, and say so at once, in one
line: `Held #<n>: overlaps #<m> on <path>. Queued behind #<m>.` Dispatch it only after `<m>` merges.

If the overlap appears after both are already writing:

- say it immediately;
- stop merging either branch;
- keep the one closer to green and cancel the other — the user stops that session, because no tool here kills a running
  subagent;
- never merge both and reconcile later.

Probe each candidate against the base before cutting anything. For every `## Steps` item, check that the code and
the tests it names are absent at base: `git -C /home/echo/workspace/jbdc log -S'<symbol>' --oneline <slice>`, plus a
grep for the test names the step cites. A ticket whose named behaviour and tests already exist at base is
**satisfied at base**: report it with the commits that delivered it, cut no worktree, dispatch nothing, and let the
user close it. A dispatch exists to land commits, so never send one to manufacture a commit for work already in
the slice.

## 3. Dispatch

One subagent per ticket after the 2b gate passes: `agent: "ticket-implementer"`, `background: true`. Default
mode passes no `model` parameter — the agent file pins `opencode-go/deepseek-v4.1-flash#high`; muse mode
(§0b) passes `model: "opencode/muse-ember-1.1-free#high"`. Prompt:

```
#<n>. worktree /home/echo/workspace/wt/<n>, branch ticket/<n>-<slug>,
slice <slice>, base <sha>.
```

Nothing else — the agent file carries the procedure. The `model` is a tool parameter, never prompt text.
Do not paste skills into the prompt.

Confirm the pinned provider and variant took before the ticket spends its run:

```
sqlite3 ~/.local/share/opencode/opencode.db \
  "select model->>'$.providerID', model->>'$.variant' from session_v2 where title='Implement #<n>' order by time_created desc limit 1;"
```

It must read `opencode-go|high` for an implementer in default mode, and `opencode|high` in muse mode. A null,
another provider, or any other variant means the dispatch dropped the pin — the tool call accepting the
dispatch is not evidence. Redispatch against the same base on §7's rejected-override path, and do not count
an attempt.

## 4. Review each report

1. `git -C /home/echo/workspace/wt/<n> log --oneline <base>..HEAD` — every range check reads the worktree, never the integration checkout: the integration checkout stands at the base during a wave, so a diff there is empty for every ticket and proves nothing. An empty range in the worktree is the only valid "no change" signal. On the first review, compare the final commit list to the implementer's declared steps plus the exception commits it declared (a rename, generated files, steering, a broken baseline). Each step has one `implement (#<n>): behaviour` commit; each exception travels alone and was named in the first response. A missing step, an undeclared commit, or a step collapsed into another holds the ticket: send it back with the declared list; the repairer cannot add step commits. The one exception is a step whose code is forced by the previous step's signature change: it lands in that commit when the implementer named it in the first response, and its driving test still lands in its own step. After a repair the branch carries the same list plus one `review` commit; do not reapply the check to a delta review.
2. Load the `code-review` skill and run it here, against the worktree: fixed point `<base>`, diff command `git -C /home/echo/workspace/wt/<n> diff <base>...HEAD`, commit list from the same worktree, spec the ticket itself (`gh issue view <n>`), plus the parent's `## Decisions` (titled `## Implementation Decisions` in some parents) when the ticket carries a `## Parent`. The review axes inherit this session's model; a repair (§6) dispatches `ticket-repairer` with no `model`
parameter in default mode, so its `#max` pin applies rather than the implementer's `#high`; in muse mode the
same dispatch names `opencode/muse-ember-1.1-free#max` (§0b). You own its step 4: start the two axis subagents yourself. The harness permits one level of subagent, so they run at level one from here; a subagent that loaded this skill would need level two, and the harness refuses it. Its Standards axis covers the `CODING_STANDARDS.md` judgement calls; its Spec axis covers each acceptance criterion and flags anything outside the ticket's scope. Give the Standards axis the ticket body too, and say that the body is spec: wording it mandates — a doc citation, a commit subject, a field name — is not a standards breach, while a `## Decisions` bullet that asserts behaviour is a claim the review tests against the code and the docs it cites. Give the Spec axis `CODING_STANDARDS.md` and `DESIGN.md` to resolve conflicts only: a criterion a repo doc forbids or overrides is a **Conflict**, not a miss — name the criterion, the doc, and the winner. Repo docs win on imports; `DESIGN.md` wins on visual decisions.
3. Skim the diff for scope; do not line-read it. `git diff --stat <base>...HEAD`, `git diff --name-only <base>...HEAD`, and the step subjects. Confirm the file set matches the ticket's package and screens; anything outside the ticket is a finding, not a bonus. The axes read the lines.
4. Record which model dispatched the ticket: the report names it, and the repair runs the repairer's
   model (`#max`, or `opencode/muse-ember-1.1-free#max` in muse mode), not the implementer's.

Verdict: merge, repair, or `device-pending`.

A ticket whose app-verifiable criteria the implementer did not run is `device-pending`. `pnpm check` green settles
the repo criteria, not the app ones. A repo-verifiable criterion without named evidence is a repair finding;
`device-pending` covers app criteria only. A device-pending ticket may merge for the chain, but §8 must name every
unrun criterion; never report it as done.

## 5. Merge

```
test "$(git -C /home/echo/workspace/jbdc rev-parse --abbrev-ref HEAD)" = "<slice>"   # §0's branch, not a constant
git -C /home/echo/workspace/jbdc merge --ff-only ticket/<n>-<slug>   # else --no-ff, resolve here
git -C /home/echo/workspace/wt/<n> checkout --detach "$(git -C /home/echo/workspace/jbdc rev-parse HEAD)"
(cd /home/echo/workspace/wt/<n> && pnpm check)
git -C /home/echo/workspace/jbdc worktree remove /home/echo/workspace/wt/<n>
```

An `--no-ff` merge keeps git's default `Merge …` subject, or names one (`Merge #<n>: <what>`). Never
pass a lowercase `-m`: the commit-msg hook exempts only subjects starting `Merge `, and a rejected
merge is left staged.

Before the merge, read the implementer's app-criteria lines. A `device-pending` merge is allowed only with those
criteria named in §8; the user runs the build before closing the ticket.
If the merge conflicts, send the ticket back with the conflict paths; do not resolve it inside the subagent.
The gate runs in the ticket worktree, at the merge commit, because the integration checkout is also the user's
working copy: their uncommitted edits redden a tree the merge did not touch. The worktree already has its install,
so the gate costs nothing extra.
If `pnpm check` fails on the merged tree, separate cause before verdict. A failure confined to files outside the
ticket's diff is a dirty checkout or a broken baseline — confirm it at the merge commit in a scratch worktree,
report it, and do not revert. A failure inside the ticket's diff means the ticket is not green — revert the merge,
report, move on.

## 6. Repair belongs to review

Load `code-review`; its `dispatch-repair` step runs in this session. When the aggregate has `Fix` items, you write
and post the brief, then dispatch one `ticket-repairer` on the same branch — with no `model` parameter in default
mode (its agent file pins `opencode-go/deepseek-v4.1-flash#max`), or `model: "opencode/muse-ember-1.1-free#max"` in
muse mode (§0b); the skill owns the brief's format and the one-round rule, and you own the judgement that produced
the rows. `code-review` §6 then re-reviews the delta. A clean review posts a `Reviewed at <sha> — no Fix items`
comment and returns.

After the repair returns, read the delta in full:

```
git -C /home/echo/workspace/wt/<n> diff <reviewed-head>..HEAD
```

Judge three things: the hunks match the brief's `Fix` rows, nothing outside them moved, and the shape is the one
the brief named. This is the only independent look at the repair, because the reviewer commissioned it.
A move outside the brief that the repairer disclosed is a **regression candidate**, not a residual: hold the merge
until a delta Standards pass reads that commit, or send the repairer a brief that reverts the adjustment.

Escalate to a full read only when the repair touches a file outside the brief, the delta review contradicts the
repairer's report, or the ticket is `device-pending`. A still-broken `Fix` item marks the ticket stalled: report
it; a plain still-broken item earns no further brief. A finding outside the brief is a residual in §8; it does not
reopen repair, with one exception: a **regression** — a documented violation the delta review attributes to the
repair's own hunks — holds the merge and earns one second repair scoped to that violation. When the regression needs
a design decision rather than a repair, hold the branch and report.

## 7. Stalls

A step-0 report whose only content is `permission.rejected` is a configuration fault, not a ticket failure: fix the agent
file, redispatch against the same base, and do not count an attempt. The same holds for a rejected model pin — an
unknown model ID or a provider that is not connected: correct the `model`, in the agent file for default mode
(`ticket-implementer` or `ticket-repairer`) or in the dispatch override for muse mode (§0b), redispatch against the
same base, and do not count an attempt.
Any other subagent that returns without a SHA range or with no commits gets one retry continuing from its
last green commit (same worktree, same base). A second failure
marks the ticket stalled: leave the branch, report, move on. Never attempt a third time, never "just fix it yourself".
The exception is a no-commit return that names its steps as already at base: that is a **satisfied-at-base** report,
not a failed attempt. Verify it against the base (`git log -S`, the tests it cites), report it, and do not retry — a
retry can only duplicate commits.

## 8. Report

Per ticket: verdict, base sha, SHA range, commit list, model as recorded, brief link, repo ACs met/total, app ACs
unrun, findings, merge result. If the branch's history was rewritten, name the pre-rewrite head, the reason, and
the tree check in that ticket's row.

Read the models back once, across the whole wave:

```
sqlite3 -column ~/.local/share/opencode/opencode.db \
  "select substr(title,1,34) as session, agent,
          model->>'$.providerID' as provider, model->>'$.modelID' as model,
          model->>'$.variant' as variant,
          tokens_reasoning as reasoning, tokens_output as output
     from session_v2
    where parent_id = '$OPENCODE_SESSION_ID'
    order by time_created;"
```

In default mode, implementer rows answer as `provider = opencode-go, model = deepseek-v4.1-flash, variant = high`
and repairer rows as `provider = opencode-go, model = deepseek-v4.1-flash, variant = max`. In muse mode both read
`provider = opencode, model = muse-ember-1.1-free`, implementers at `variant = high` and repairers at `variant = max`.
Each row has reasoning tokens above zero. A different provider, a null or mismatched model or variant, or the
default pin in a muse wave means the dispatch dropped the model, whatever the tool call accepted. The subagent's
title is its dispatch `description` (§3's prompt fixes that as `Implement #<n>`), so a title filter for
`Implement ticket%`
matches nothing; read the ticket rows by `agent`. Review-axis sessions are also children of this session and inherit
its model, so their provider and variant are the session's, not a ticket pin's.

Held tickets, each with the blocking ticket and the path: `#<n> held behind #<m> (path)`.
Then: integration branch name and tip, `pnpm check` result, tickets stalled or skipped with reasons, and the open question list.
Never push, never close tickets, never edit labels, never edit a body beyond a tick — the user does that. Tick the
repo criteria only when the user asks, with `node scripts/tick-issue.mjs <plan.json>`: one exact needle per
criterion, and it aborts before writing when a needle misses or is ambiguous. Never tick an app criterion, and
never tick `## Done when`.
