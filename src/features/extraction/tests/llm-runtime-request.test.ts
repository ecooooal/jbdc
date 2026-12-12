import { buildExtractionSchema } from "../lib/benchmark";
import type { FieldDef } from "../lib/contracts";
import type { LlmCompletionRequest } from "../lib/llm-extractor";
import { runtimeCompletionRequest } from "../lib/llm-runtime-request";
import { LLM_COMPLETION_SETTINGS } from "../lib/llm-settings";

function field(overrides: Pick<FieldDef, "key"> & Partial<FieldDef>): FieldDef {
  return { label: overrides.key, kind: "line", authority: "llm", hint: "", ...overrides };
}

const FIELDS: readonly FieldDef[] = [
  field({ key: "silhouette" }),
  field({ key: "neckline" }),
  field({ key: "sleeveType" }),
];

const SCHEMA = buildExtractionSchema(FIELDS);

const REQUEST = {
  ...LLM_COMPLETION_SETTINGS,
  messages: [
    { role: "system" as const, content: "Read the transcript." },
    { role: "user" as const, content: "A cream wool coat." },
  ],
  n_predict: 40,
};

describe("runtimeCompletionRequest", () => {
  it("answers the port's schema in the response format the runtime reads", () => {
    const request: LlmCompletionRequest = { ...REQUEST, json_schema: JSON.stringify(SCHEMA) };

    const runtime = runtimeCompletionRequest(request);

    expect(runtime.response_format).toEqual({
      type: "json_schema",
      json_schema: { schema: SCHEMA },
    });
  });

  it("answers no response format for a request without a schema", () => {
    expect(runtimeCompletionRequest(REQUEST)).not.toHaveProperty("response_format");
  });

  it("drops the unread json_schema field so the runtime's grammar has one source", () => {
    const runtime = runtimeCompletionRequest({ ...REQUEST, json_schema: "{}" });

    expect(runtime).not.toHaveProperty("json_schema");
  });
});
