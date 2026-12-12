import { screen } from "@testing-library/react-native";
import { renderEdit, setupEditDesignFixtures } from "./edit-design-screen-fixtures";

jest.mock("../lib/use-design-detail", () => ({
  useDesignDetail: () => ({ design: null, error: undefined, status: "loading" }),
}));
jest.mock("@/shared/lib/dictation-flag", () => ({ DICTATION_ENABLED: true }));
jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

test("loading Edit shows the frame and never mounts the dictation dock", async () => {
  await renderEdit("design-1");

  expect(screen.getByTestId("edit-loading")).toBeTruthy();
  expect(screen.queryByTestId("dictation-dock")).toBeNull();
  expect(screen.queryByTestId("dictation-control")).toBeNull();
});
