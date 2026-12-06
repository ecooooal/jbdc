import { screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { createTempDatabase } from "@/features/database/testing";
import { renderLibraryScreen } from "./library-screen-fixtures";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

// The flag build's gear menu: the Voice Feature row exists only with
// `EXPO_PUBLIC_DICTATION=1`, so this suite renders the build that has it.
jest.mock("@/shared/lib/dictation-flag", () => ({ DICTATION_ENABLED: true }));

// The native dropdown's portal waits for a trigger measurement Jest never
// fires. Render its rows inline, inside the real root and items, so the tests
// reach the flag's row the way the rest of the settings menu's rows are tested.
jest.mock("@/shared/components/ui/dropdown-menu", () => {
  const actual = jest.requireActual("@/shared/components/ui/dropdown-menu");
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    ...actual,
    DropdownMenuContent: ({ children }: { children?: ReactNode }) =>
      React.createElement(View, null, children),
  };
});

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  jest.clearAllMocks();
});

afterEach(() => {
  dispose();
});

test("the gear menu shows Voice Feature with the flag and opens its route", async () => {
  const user = userEvent.setup();

  await renderLibraryScreen(database);

  const item = screen.getByRole("menuitem", { name: "Voice Feature" });

  await user.press(item);

  expect(router.push).toHaveBeenLastCalledWith("/voice-feature");
});
