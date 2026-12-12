import type { LlmCompletionRequest } from "./llm-extractor";

/**
 * The translation from the extractor's runtime-agnostic port into llama.rn's
 * completion dialect. The port carries the real schema as a JSON string in
 * `json_schema`, a field the runtime's types declare but never read; its
 * grammar comes only from `response_format`. The two device-only callers —
 * the shipping extractor's adapter and the benchmark probe — share this one
 * pure function, so a suite can drive the dialect without native code.
 */

/** The response format the runtime reads: the one place its grammar comes from. */
export type LlmResponseFormat = {
  type: "json_schema";
  json_schema: { schema: object };
};

/** One request in the runtime's own dialect: no unread `json_schema`, an optional `response_format`. */
export type LlmRuntimeCompletionRequest = Omit<LlmCompletionRequest, "json_schema"> & {
  response_format?: LlmResponseFormat;
};

/** A port request, or the same shape with its schema left out when a caller samples no grammar. */
export type LlmPortCompletionRequest = Omit<LlmCompletionRequest, "json_schema"> & {
  json_schema?: string;
};

/**
 * Translates a completion request from the port into the dialect the runtime
 * reads. The port's schema string becomes `response_format`'s `schema` object,
 * so the grammar's keys are the field keys exactly; the port's own
 * `json_schema` field is dropped because the runtime never reads it. A request
 * without a schema answers no `response_format`, so the runtime samples
 * unconstrained.
 */
export function runtimeCompletionRequest(
  request: LlmPortCompletionRequest,
): LlmRuntimeCompletionRequest {
  const { json_schema: jsonSchema, ...rest } = request;

  if (jsonSchema === undefined) return rest;

  return {
    ...rest,
    response_format: { type: "json_schema", json_schema: { schema: JSON.parse(jsonSchema) } },
  };
}
