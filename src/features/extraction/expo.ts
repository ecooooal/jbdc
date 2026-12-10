/**
 * Extraction — Expo entry. The app root composes the one real benchmark from
 * these adapters; llama.rn enters the app only here and in
 * `lib/expo-llm-benchmark.ts` and `lib/expo-llm-extractor.ts`.
 */
export { createExpoLlmBenchmark } from "./lib/expo-llm-benchmark";
export { createExpoLlmExtractor } from "./lib/expo-llm-extractor";
