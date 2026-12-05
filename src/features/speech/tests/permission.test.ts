import { SttError } from "../lib/contracts";
import { ensureMicrophonePermission, type MicrophoneAnswer } from "../lib/permission";

function ask(answer: MicrophoneAnswer) {
  return async () => answer;
}

describe("the microphone permission", () => {
  test("a granted request lets the microphone open", async () => {
    await expect(ensureMicrophonePermission(ask("granted"))).resolves.toBeUndefined();
  });

  test("a denied request is a permission-stage error", async () => {
    const requesting = ensureMicrophonePermission(ask("denied"));

    await expect(requesting).rejects.toBeInstanceOf(SttError);
    await expect(requesting).rejects.toMatchObject({ stage: "permission" });
  });

  test("never ask again is the same permission-stage error", async () => {
    await expect(ensureMicrophonePermission(ask("never-ask-again"))).rejects.toMatchObject({
      stage: "permission",
    });
  });
});
