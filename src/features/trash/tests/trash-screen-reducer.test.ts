import { createReducerTester } from "@/shared/testing/reducer-tester";
import {
  createInitialTrashScreenState,
  trashScreenReducer,
  type TrashScreenState,
} from "../lib/trash-screen-reducer";

const COAT = "design-wool-coat";
const DRESS = "design-linen-dress";

/** The one effect a confirmed purge declares. */
const PURGE_COAT = { type: "purge-design", designId: COAT } as const;

/** The one effect a Restore declares. */
const RESTORE_COAT = { type: "restore-design", designId: COAT } as const;

function ask(designId: string): TrashScreenState {
  return trashScreenReducer(createInitialTrashScreenState(), {
    type: "delete-requested",
    designId,
  }).state;
}

describe("the Trash screen's purge question", () => {
  test("starts closed", () => {
    expect(createInitialTrashScreenState()).toEqual({ confirming: null });
  });

  test("the trash control asks about one row and writes nothing", () => {
    const tester = createReducerTester(trashScreenReducer, createInitialTrashScreenState());

    tester.send({ type: "delete-requested", designId: COAT });

    expect(tester.getState()).toEqual({ confirming: { designId: COAT } });
    expect(tester.getEffects()).toEqual([]);
  });

  test("asking about another row moves the question to it", () => {
    const state = ask(COAT);

    expect(trashScreenReducer(state, { type: "delete-requested", designId: DRESS }).state).toEqual({
      confirming: { designId: DRESS },
    });
  });

  test("Keep closes the question and writes nothing", () => {
    const tester = createReducerTester(trashScreenReducer, ask(COAT));

    tester.send({ type: "delete-dismissed" });

    expect(tester.getState()).toEqual({ confirming: null });
    expect(tester.getEffects()).toEqual([]);
  });

  test("Delete closes the question and declares the one purge", () => {
    const tester = createReducerTester(trashScreenReducer, ask(COAT));

    tester.send({ type: "delete-confirmed" });

    expect(tester.getState()).toEqual({ confirming: null });
    expect(tester.getEffects()).toEqual([PURGE_COAT]);
  });

  test("a confirm with no question open declares nothing", () => {
    const tester = createReducerTester(trashScreenReducer, createInitialTrashScreenState());

    tester.send({ type: "delete-confirmed" });

    expect(tester.getState()).toEqual({ confirming: null });
    expect(tester.getEffects()).toEqual([]);
  });

  test("a second confirm after the question closed declares nothing more", () => {
    const tester = createReducerTester(trashScreenReducer, ask(COAT));

    tester.send({ type: "delete-confirmed" });
    tester.send({ type: "delete-confirmed" });

    expect(tester.getEffects()).toEqual([PURGE_COAT]);
  });
});

describe("the Trash screen's Restore", () => {
  test("one press declares the one restore and changes no state", () => {
    const tester = createReducerTester(trashScreenReducer, createInitialTrashScreenState());

    tester.send({ type: "restore-requested", designId: COAT });

    expect(tester.getState()).toEqual({ confirming: null });
    expect(tester.getEffects()).toEqual([RESTORE_COAT]);
  });
});
