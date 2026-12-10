import { LLM_COMPLETION_SETTINGS, LLM_CONTEXT_SETTINGS } from "../lib/llm-settings";

describe("the LLM context settings", () => {
  it("creates the context with the decided load parameters", () => {
    expect(LLM_CONTEXT_SETTINGS).toEqual({
      n_ctx: 2048,
      n_parallel: 1,
      n_gpu_layers: 0,
      n_threads: 4,
      use_mmap: true,
    });
  });

  it("leaves speculative decoding unset and hardcodes no end-of-sequence token", () => {
    expect(LLM_CONTEXT_SETTINGS).not.toHaveProperty("speculative");
    expect(LLM_CONTEXT_SETTINGS).not.toHaveProperty("spec_type");
    expect(LLM_CONTEXT_SETTINGS).not.toHaveProperty("eos");
    expect(LLM_CONTEXT_SETTINGS).not.toHaveProperty("model_draft");
  });
});

describe("the LLM completion settings", () => {
  it("keeps thinking off and decoding deterministic", () => {
    expect(LLM_COMPLETION_SETTINGS).toEqual({
      enable_thinking: false,
      temperature: 0,
      top_k: 1,
      seed: 42,
    });
  });
});
