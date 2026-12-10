import { VOICE_FEATURE_MANIFEST } from "../index";

const QWEN_REVISION = "f36b1ea49a332ede8fe5f389bbf5b3575ef71f48";

describe("the Voice Feature model manifest", () => {
  test("lists both stacks' three files in download order", () => {
    expect(VOICE_FEATURE_MANIFEST.files.map((file) => file.fileName)).toEqual([
      "ggml-base.en-q8_0.bin",
      "ggml-silero-v6.2.0.bin",
      "Qwen_Qwen3.5-0.8B-Q4_K_M.gguf",
    ]);
  });

  test("pins the extraction model's revision, bytes, and checksum", () => {
    const qwen = VOICE_FEATURE_MANIFEST.files.at(-1);

    expect(qwen).toEqual({
      fileName: "Qwen_Qwen3.5-0.8B-Q4_K_M.gguf",
      bytes: 579_615_840,
      sha256: "fb044e93939a70469c905781334f5de1e6c8b608ced6cbc8c9249bd4127d9526",
      url: `https://huggingface.co/bartowski/Qwen_Qwen3.5-0.8B-GGUF/resolve/${QWEN_REVISION}/Qwen_Qwen3.5-0.8B-Q4_K_M.gguf`,
    });
  });

  test("every entry pins a revision URL, an exact byte count, and a SHA-256 checksum", () => {
    for (const file of VOICE_FEATURE_MANIFEST.files) {
      expect(file.url).toMatch(/\/resolve\/[0-9a-f]{40}\//);
      expect(Number.isInteger(file.bytes)).toBe(true);
      expect(file.bytes).toBeGreaterThan(0);
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  test("the three files total 662,282,749 bytes, shown as 662 MB", () => {
    const total = VOICE_FEATURE_MANIFEST.files.reduce((sum, file) => sum + file.bytes, 0);

    expect(total).toBe(662_282_749);
    expect(VOICE_FEATURE_MANIFEST.totalLabel).toBe("662 MB");
  });
});
