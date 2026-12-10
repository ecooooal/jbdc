/**
 * The shipping LLM load and completion settings, decided in #174 and pinned
 * here driver-free so a suite can hold them without the native runtime. The
 * keys are llama.rn's own parameter names; the Expo adapter spreads them into
 * `initLlama` and `completion`, and nothing else in the app sets them.
 *
 * The context window is 2048 tokens: an unconfigured context allocates the
 * model's full 262,144 tokens. One parallel sequence, because the default of
 * eight multiplies memory eightfold. Zero GPU layers: the target device's GPU
 * is below the acceleration cut-offs. Four threads for the four fast cores,
 * and memory mapping on. Speculative decoding stays unset, and no
 * end-of-sequence token is set: the model file and the upstream card disagree
 * on it, so the runtime reads it from the file.
 */
export const LLM_CONTEXT_SETTINGS = {
  n_ctx: 2048,
  n_parallel: 1,
  n_gpu_layers: 0,
  n_threads: 4,
  use_mmap: true,
} as const;

/**
 * How a shipping completion samples. Thinking mode stays off, and decoding is
 * deterministic — temperature 0, top-k 1, a fixed seed — so the same prompt
 * gives the same output every time.
 */
export const LLM_COMPLETION_SETTINGS = {
  enable_thinking: false,
  temperature: 0,
  top_k: 1,
  seed: 42,
} as const;
