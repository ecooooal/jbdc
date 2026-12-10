# Features — deep modules

Every folder here is a deep module. Import a feature only through its root
entries; `lib/` and `tests/` are private.

| Feature     | Public entries                                            | Owns                                                                                                                                                                                                             |
| ----------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`  | `index.ts`, `react.tsx`, `testing.ts`, `testing-live.tsx` | Database port, schema, migrations, seed, live reads                                                                                                                                                              |
| `designs`   | `index.ts`, `react.ts`                                    | Design records, their editable field set and Material uses, create and edit forms, Detail                                                                                                                        |
| `history`   | `index.ts`, `react.ts`                                    | Append-only design Events, the edit diff, History                                                                                                                                                                |
| `images`    | `index.ts`, `react.tsx`, `expo.ts`, `testing.ts`          | Image kinds, the derived Cover, the journey stages and their gallery, the notes under the pager, the Image store and picker ports with their Expo adapters, the image URI provider, and the three image writes — attach and remove through `writeImages`, a kind change through `reclassifyImage`, and notes through `writeImageNotes` |
| `library`   | `index.ts`, `react.ts`                                    | Library query, grid, cards                                                                                                                                                                                       |
| `materials` | `index.ts`, `react.ts`                                    | The owner's Material list, names, and creation                                                                                                                                                                   |
| `pipeline`  | `index.ts`                                                | The one package permitted to import both stacks: the Voice Feature's composed three-file model manifest, the field list, merge, validator, and pipeline state machine, and the corpus evaluation harness with its frozen held-out split |
| `settings`  | `index.ts`, `react.ts`                                    | Device-local preferences                                                                                                                                                                                         |
| `speech`    | `index.ts`, `react.tsx`, `testing.ts`                     | The offline dictation capability: the speech engine and Voice Feature delivery contracts, the model manifest, the transcript builder, the voice-readiness reducer, the Voice Feature screen, and the developer-only A7 corpus writer |
| `taxonomy`  | `index.ts`, `react.ts`                                    | Category and Collection lists, names and labels, creation, soft deletion, and the management screen                                                                                                              |
| `trash`     | `index.ts`                                                | The one write that moves a Design to Trash: its deleted time set, no Event recorded, and its History, Images, and Material uses left in place                                                                    |

`index.ts` is driver-free: domain functions, constants, and types. `react.ts`
holds components and hooks for route files. The anatomy and import rules live
in `docs/EXPO-FOLDER-STRUCTURE.md`.

`designs` is the largest package; its files and reducers are mapped in
`src/features/designs/README.md`.
