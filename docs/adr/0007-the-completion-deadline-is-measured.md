# The completion deadline is the measurement's, not a share of the readable target

#174 set the extraction's completion deadline to the five-second readable target minus a 2.5 s speech share: 2.5 s for prefill and decode together. The target device's measured table — G0 on the 6 GB Redmi Note 13 4G, a release build with the shipping context settings and the real schema — answers 31.8 tokens per second prefill and 12.9 decode, so the prompt plus a dictation transcript alone outruns 2.5 s. Every extraction timed out, and the run record carried zero prefill, zero decode, and no raw answer whatever the transcript said.

The budget is now what the measurement affords: an about-ten-second completion deadline, prefill included, from six seconds of measured prefill for the prompt plus the transcript and four of measured decode for the three short fields. The generation cap derives from what that deadline leaves after prefill at the measured decode rate, held conservatively below the affordance, so a slow run ends by the deadline and never at the cap's hard truncation. The five-second readable target keeps governing when the review sheet reads; it no longer sets when the last token lands.

## Consequences

- #174's line "never a longer budget" over the five-second readable target minus a speech share is superseded: the readable target governs the sheet, and a separate, measured deadline governs the completion.
- The benchmark probe and the shipping extractor read one budget definition, `DEFAULT_LLM_BUDGET` in the extraction package; `llmBudgetFromBenchmark` returns that shipped deadline and re-derives the generation cap from a run's measured prefill and decode rate.
- A completion that outruns the deadline still answers the all-or-nothing timeout run record with an empty candidate set, and hitting the cap is still a hard truncation error.
- Prompt prose grows prefill and trades against the deadline, so prompt changes belong to the quality phase; this ADR changes no prompt.
