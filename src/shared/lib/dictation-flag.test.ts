const original = process.env.EXPO_PUBLIC_DICTATION;

/** Reads the flag afresh, as a new build would. */
function readFlag(): boolean {
  let enabled = false;

  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh module sees the env as a new build would.
    enabled = (require("./dictation-flag") as { DICTATION_ENABLED: boolean }).DICTATION_ENABLED;
  });

  return enabled;
}

afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_DICTATION;
  else process.env.EXPO_PUBLIC_DICTATION = original;

  jest.resetModules();
});

describe("the dictation flag", () => {
  test("is on only when the build sets EXPO_PUBLIC_DICTATION=1", () => {
    process.env.EXPO_PUBLIC_DICTATION = "1";
    expect(readFlag()).toBe(true);

    process.env.EXPO_PUBLIC_DICTATION = "0";
    expect(readFlag()).toBe(false);

    process.env.EXPO_PUBLIC_DICTATION = "true";
    expect(readFlag()).toBe(false);
  });

  test("is off when the build sets nothing", () => {
    delete process.env.EXPO_PUBLIC_DICTATION;

    expect(readFlag()).toBe(false);
  });
});
