import { useDatabase } from "@/features/database/react";
import { rebuildTaxonomySearchText } from "@/features/designs";
import { renameTaxonomyEntry, type RenameEntry } from "@/features/taxonomy";
import { TaxonomyScreen } from "@/features/taxonomy/react";

export default function TaxonomyRoute() {
  const database = useDatabase();
  const renameEntry: RenameEntry = (kind, id, draft) =>
    renameTaxonomyEntry(database, kind, id, draft, rebuildTaxonomySearchText);

  return <TaxonomyScreen renameEntry={renameEntry} />;
}
