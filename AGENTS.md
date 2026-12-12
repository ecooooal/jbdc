# JBDC

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Frontend Skill Gate

Any edit to frontend code starts by loading these skills with the `skill` tool, all three, before the first edit:

- `expo-design-system`
- `expo-animation`
- `uniwind`

A frontend file is any `.tsx` under `src/`, any `.ts` under `src/app/` or a `components/` folder, and any `.css` under `src/`. Tests under `tests/` are not UI edits. The gate is enforced by `.opencode/plugins/frontend-skill-gate/`: a frontend edit is denied until all three skills have loaded in the session. If a skill fails to load, stop and report it; do not edit around the gate.

After the three skills, read by change class:

- **Token-only** — a class or token value on an existing component, with no state, copy, layout, or new file: the critique or ticket, the target component, and `.agents/skills/impeccable/scripts/impeccable design-lookup --target <path> <component>`. Skip `CODING_STANDARDS.md`, `docs/FRONTEND_STATE.md`, `docs/EXPO-FOLDER-STRUCTURE.md`, `GLOSSARY.md`, and the ADRs.
- **Structure, state, copy, new surface, or a new test file**: read `docs/FRONTEND_STATE.md`, `docs/EXPO-FOLDER-STRUCTURE.md`, `GLOSSARY.md`, the ADRs the surface touches, and the plan or ticket; for a design pass, `DESIGN.md`, `PRODUCT.md`, `.impeccable/design-full.md`, and `.impeccable/design.json`.

A design pass commits its own diff when `pnpm check` passes, as `fix (impeccable, <surfaces>): <what>` — for ticket work, on the branch carrying the ticket. `CODING_STANDARDS.md` owns the commit rules.

`expo-data-fetching` and `expo-sqlite` are not part of this gate yet; load them when the work fetches or caches data, or touches the database. `pnpm check` is the exit condition.

## Expo has changed — do not trust your training data

For an API's shape, the installed package's own `.d.ts` files are the authority — read them, not the docs. Where they live varies by package (`build/`, `lib/typescript/`, …), so look, don't assume a path: the `exports` map in the package's own `package.json` names the `.d.ts` each entry point serves — read the file it names, and grep the symbol only there. Search the docs (`npx @expo/agent-cli docs:search <query>`, which prints `file:line`) when the question is behaviour, a deprecation, or how a config plugin acts on native — the places types cannot answer. Read the `expo` major in `package.json` first, and fetch `https://docs.expo.dev/versions/v<major>.0.0/` only when the search has no match. For anything else, start at https://docs.expo.dev/llms.txt. Never answer from memory.

## Pointers

- Commands and device checks: `docs/EXPO-COMMANDS.md` (`pnpm device ui|tap|shot|state`).
- Navigation and routing: `docs/EXPO-NAVIGATION-ROUTING.md`
- EAS: `docs/EXPO-EAS.md`
- Feature map: `src/features/README.md`
- Database: `docs/EXPO-DB.md`
- Issue tracker: `docs/agents/issue-tracker.md`
- Triage labels: `docs/agents/triage-labels.md`
- Domain docs: `GLOSSARY.md`, `docs/adr/`

## Hard rules

- Precedence when sources disagree: GitHub issues (scope and specs) → `docs/adr/` (decisions) → `GLOSSARY.md` (vocabulary) → `docs/JBDC-PRD.md` (intent).
- Use the vocabulary in `GLOSSARY.md` when naming anything. A term that is not in it is not a term.
- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies.
- `docs/architecture-reviews/` holds throwaway working artifacts (architecture maps and review reports). They describe old commits and go stale. Never read them — read the code, `docs/adr/`, `GLOSSARY.md` and the other `docs/*.md` instead. Writing there is still fine.
- Git access is read-only: the GitHub token manages issues and PRs but cannot push commits. Hand branch pushes (`git push`) to the user, then open the PR with `gh` once the branch is on the remote.
- Packages under `src/features` are deep modules — import only through a package's entry points (its root files); everything in `lib/`/`tests/` is private.
- Reviewing a diff: read `CODING_STANDARDS.md` before approving. It holds the judgement calls CI cannot enforce; types, lint, imports, and the frontend-state guard are checked in CI. Test quality and interface design are review judgement.

## Design and state

Repo docs win on architecture, tests, imports, and naming; `DESIGN.md` wins on visual decisions; `PRODUCT.md` wins on voice. The skill's references never override the first.

- `DESIGN.md` is the compact map; the prose record is `.impeccable/design-full.md` and its sidecar is `.impeccable/design.json`. A visual rule or component change lands in all three, and the full record states a rule more than once (overview, rules, don'ts) — grep its old wording before editing.
- A design decision that changes state lives in the surface reducer (`src/features/<feature>/lib/<surface>-reducer.ts`). Route changes, app backgrounding, and leaving a screen are flush exits, not component `useState`. A component effect may subscribe and dispatch a fact; it never sets state and never decides.
- Decisions are tested on the reducer; rendered tests cover wiring only. Never cover one rule in both layers.
- Resolve every colour, type, spacing, and radius through `DESIGN.md` / `src/global.css`; no hardcoded values.
- If the design needs a new rule, stop and file a ticket; do not smuggle it into the diff.
- When the impeccable skill is active, route all source-code edits through the `impeccable-worker` subagent; the main thread owns design direction, review, fix briefs, and the commit — the worker never commits.
- `muse` in the request swaps the worker's pinned DeepSeek model for Muse Ember 1.1 Free: dispatch `impeccable-worker` with `model: "opencode/muse-ember-1.1-free#max"`. An explicit tool parameter wins over the agent file's pin.
- Dispatch a fresh worker session per step, and reuse the session only inside that step's fix rounds. A worker's window only grows: a long one asserts from memory instead of reading files, and a mid-ticket compaction is the worst moment to lose the design context.
- Write every brief to run cold: name the canonical mechanism file for each behavior it specifies (`usePressFeedback`, never "copy the neighbors"), and state the landed context as commits. A pointer the brief carries is a fact the worker never re-derives.
- A brief that changes a rule names every artifact that states it and every statement of it, by heading rather than line number: `.impeccable/design-full.md` repeats a rule, so one paragraph is never the whole edit.
- Quote the ticket's `### Verifiable in the repo` lines in the brief, and require the worker's report to mark each criterion satisfied, open, or not yet addressable. `docs/agents/issue-tracker.md` owns the loop.
