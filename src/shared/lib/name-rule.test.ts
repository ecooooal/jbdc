import { parseName, type NamePolicy } from "./name-rule";

const designName: NamePolicy = { cap: 120, noun: "design" };

test("returns the typed name with its surrounding whitespace removed", () => {
  expect(parseName("  Aurora coat\n", designName)).toEqual({
    kind: "named",
    name: "Aurora coat",
  });
});

test("refuses whitespace alone as an empty name", () => {
  expect(parseName(" \n\t ", designName)).toEqual({
    kind: "refused",
    message: "A design needs a name.",
  });
});

test("accepts a name exactly at the policy's cap after trimming", () => {
  const name = "a".repeat(designName.cap);

  expect(parseName(`  ${name}  `, designName)).toEqual({ kind: "named", name });
});

test("names the policy's cap when the name is too long", () => {
  expect(parseName("a".repeat(designName.cap + 1), designName)).toEqual({
    kind: "refused",
    message: `A design name can be at most ${designName.cap} characters.`,
  });
});

test("lets a policy replace the empty sentence", () => {
  const note: NamePolicy = {
    cap: 280,
    noun: "note",
    emptyMessage: "A note needs words.",
  };

  expect(parseName("   ", note)).toEqual({ kind: "refused", message: "A note needs words." });
});

test("lets a policy replace the too-long sentence", () => {
  const note: NamePolicy = {
    cap: 280,
    noun: "note",
    tooLongMessage: "A note can be at most 280 characters.",
  };

  expect(parseName("a".repeat(note.cap + 1), note)).toEqual({
    kind: "refused",
    message: "A note can be at most 280 characters.",
  });
});
