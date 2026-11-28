import { render, screen } from "@testing-library/react-native";
import { SectionHeading } from "./section-heading";

test("names the section and counts what it holds", async () => {
  await render(<SectionHeading label="Collection" count={3} />);

  expect(screen.getByRole("heading", { name: "Collection" })).toBeTruthy();
  expect(screen.getByText("3")).toBeTruthy();
});
