import {
  armedDeleteReducer,
  clearArmedDelete,
  type ArmedDeleteEvent,
} from "../lib/armed-delete-reducer";

/** The owner pressing one row's trash control. */
function press(noteId: string): ArmedDeleteEvent {
  return { type: "delete-pressed", noteId };
}

describe("the armed-delete slice", () => {
  test("the first press arms the pressed row", () => {
    expect(armedDeleteReducer(null, press("n1"))).toEqual({
      state: "n1",
      confirmedNoteId: null,
    });
  });

  test("a second press on the armed row answers its id and leaves nothing armed", () => {
    const armed = armedDeleteReducer(null, press("n1")).state;
    const second = armedDeleteReducer(armed, press("n1"));

    expect(second).toEqual({ state: null, confirmedNoteId: "n1" });
  });

  test("pressing another row replaces the armed row", () => {
    const armed = armedDeleteReducer(null, press("n1")).state;
    const another = armedDeleteReducer(armed, press("n2"));

    expect(another).toEqual({ state: "n2", confirmedNoteId: null });
  });

  test("clearing empties the armed id", () => {
    const armed = armedDeleteReducer(null, press("n1")).state;

    expect(clearArmedDelete(armed)).toBeNull();
  });
});
