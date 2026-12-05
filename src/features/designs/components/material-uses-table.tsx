import { Pressable, View } from "react-native";
import type { MaterialUse } from "@/features/designs";
import { AddRow, EmptyLine } from "@/shared/components/empty-state";
import { Hairline, ListGroup } from "@/shared/components/list-group";
import { SectionHeading } from "@/shared/components/section-heading";
import { Text } from "@/shared/components/ui/text";
import { cn } from "@/shared/lib/utils";
import { materialUseRoleLabel } from "../lib/material-use-role";
import { RowPencil } from "./row-pencil";

/**
 * The mark each role keeps in Detail's table. A Main use speaks in the wood the
 * system spends on what the Owner chose; a Secondary one in the Sage it spends
 * on what the work is doing; an Other one in the quiet thread, because nothing
 * is being said about it. Sanded Wood lifts in dark because Deep Wood reaches
 * only 2.55:1 against the dark paper, and the mark is what has to be seen.
 */
const ROLE_MARK: Record<MaterialUse["role"], string> = {
  main: "bg-selection dark:bg-primary",
  secondary: "bg-secondary",
  other: "bg-muted-foreground",
};

/**
 * The role column. Detail leads it with the role's mark, so what the Owner chose
 * and what the work is doing sit side by side in one table; Edit keeps the plain
 * label, because a form names what it is asking for and marks nothing. The label
 * is always present, so the mark never has to carry the meaning alone.
 */
function RoleCell({
  role,
  className,
  marked,
}: {
  role: MaterialUse["role"];
  className?: string;
  marked: boolean;
}) {
  if (!marked) {
    return (
      <Text variant="muted" className={className}>
        {materialUseRoleLabel(role)}
      </Text>
    );
  }

  return (
    <View className={cn(className, "flex-row items-center gap-1")}>
      <View className={cn("size-1.5 shrink-0 rounded-full", ROLE_MARK[role])} />
      <Text variant="muted">{materialUseRoleLabel(role)}</Text>
    </View>
  );
}

/**
 * The `Material / Colour / Role` table. Edit passes `onUsePress` so a row opens
 * its sheet and `onAddPress` so `＋ Add material` becomes the block's last row,
 * inside the same outline; Detail renders the same rows read-only. Uses arrive
 * already ordered by role then Material name.
 *
 * Edit's table is the bordered card with its filled header. Each use trails one
 * pencil in the fourth column and takes the press wash; the add row carries the
 * Plus glyph and the same wash. Detail drops the border and the pencil, and
 * gives each Material name the medium weight the system gives it, so the
 * Specification's payload reads above the field rows instead of as another one
 * of them. Both variants open with the block's own index line — `Materials`, the
 * spool mark, and a Thread Line to the edge — so the Specification names the
 * block it holds on either screen. Detail also leads each role with its mark, so
 * the wood of what the Owner chose and the Sage of what the work is doing sit
 * side by side in one table. One hairline separates each use.
 */
export function MaterialUsesTable({
  uses,
  onUsePress,
  onAddPress,
  variant,
}: {
  uses: MaterialUse[];
  onUsePress?: (materialUse: MaterialUse) => void;
  onAddPress?: () => void;
  variant: "edit" | "detail";
}) {
  const isDetail = variant === "detail";

  // Detail gives the Material name the room its medium weight needs; Edit keeps
  // the card's even split and spends 16px on the trailing pencil.
  const column = isDetail
    ? { material: "flex-[5]", colour: "flex-[4]", role: "flex-[3]" }
    : { material: "flex-[2]", colour: "flex-[2]", role: "flex-1" };
  const caption = "text-muted-foreground";

  return (
    <>
      <SectionHeading
        label="Materials"
        mark="material"
        size="body"
        tone="ink"
        className={cn("mb-2", isDetail && "mt-2")}
      />

      <ListGroup className={cn(isDetail && "rounded-none border-0")}>
        <View
          className={cn(
            "flex-row gap-3",
            isDetail ? "pb-2" : "border-border bg-muted/40 border-b px-4 py-2",
          )}
        >
          <Text
            variant={isDetail ? "labelSm" : "small"}
            className={cn(column.material, isDetail && caption)}
          >
            Material
          </Text>
          <Text
            variant={isDetail ? "labelSm" : "small"}
            className={cn(column.colour, isDetail && caption)}
          >
            Colour
          </Text>
          <Text
            variant={isDetail ? "labelSm" : "small"}
            className={cn(column.role, isDetail && caption)}
          >
            Role
          </Text>
          {onUsePress ? <View className="w-4" /> : null}
        </View>

        {uses.length === 0 ? (
          <EmptyLine
            row={!isDetail}
            divided={!isDetail && !!onAddPress}
            className={cn(isDetail && "py-3")}
          >
            No materials added
          </EmptyLine>
        ) : (
          uses.map((materialUse) => {
            const row = (
              <Pressable
                key={materialUse.id}
                onPress={onUsePress ? () => onUsePress(materialUse) : undefined}
                accessibilityRole={onUsePress ? "button" : undefined}
                accessibilityLabel={
                  onUsePress
                    ? `Edit ${materialUse.materialName} (${materialUse.colour})`
                    : undefined
                }
                className={cn(
                  "flex-row gap-3",
                  isDetail
                    ? "py-3"
                    : cn("border-border border-b px-4 py-3", !onAddPress && "last:border-b-0"),
                  onUsePress && "active:bg-accent",
                )}
              >
                <Text className={cn(column.material, isDetail && "font-medium")}>
                  {materialUse.materialName}
                </Text>
                <Text className={column.colour}>{materialUse.colour}</Text>
                <RoleCell role={materialUse.role} className={column.role} marked={isDetail} />
                {onUsePress ? (
                  <View className="w-4">
                    <RowPencil />
                  </View>
                ) : null}
              </Pressable>
            );

            if (!isDetail) return row;

            return (
              <View key={materialUse.id}>
                <Hairline />
                {row}
              </View>
            );
          })
        )}

        {onAddPress ? <AddRow label="Add material" onPress={onAddPress} /> : null}
      </ListGroup>
    </>
  );
}
