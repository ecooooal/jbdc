import { render, screen } from "@testing-library/react-native";
import { DESIGN_STATUSES, type DesignStatus } from "@/features/database";
import { designStatusLabel } from "@/features/designs";
import { DesignStatusBadge } from "../components/design-status-badge";

/** The five Statuses the badge wears, in the model's order. */
const BADGED_STATUSES: readonly DesignStatus[] = [
  "concept",
  "in_development",
  "approved",
  "produced",
  "rejected",
];

test("the model has five Statuses and Archived is not one of them", () => {
  expect(DESIGN_STATUSES).toEqual(BADGED_STATUSES);
});

test.each(BADGED_STATUSES)("the badge renders %s and never Archived", async (status) => {
  await render(<DesignStatusBadge status={status} />);

  expect(screen.getByText(designStatusLabel(status))).toBeTruthy();
  expect(screen.queryByText("Archived")).toBeNull();
});
