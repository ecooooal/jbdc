import { useDatabase } from "@/features/database/react";
import { rebuildTaxonomySearchText } from "@/features/designs";
import {
  collectionYearFromInput,
  renameCategory,
  renameCollection,
  type RenameEntry,
} from "@/features/taxonomy";
import { TaxonomyScreen } from "@/features/taxonomy/react";

export default function TaxonomyRoute() {
  const database = useDatabase();
  const renameEntry: RenameEntry = (kind, id, draft) =>
    database.transaction((tx) => {
      const renamed =
        kind === "category"
          ? renameCategory(tx, id, { name: draft.name })
          : renameCollection(tx, id, {
              name: draft.name,
              year: collectionYearFromInput(draft.year),
            });

      if (!renamed) return null;

      rebuildTaxonomySearchText(tx, kind, id);
      return renamed;
    });

  return <TaxonomyScreen renameEntry={renameEntry} />;
}
