import { useLocalSearchParams } from "expo-router";
import { useDatabase } from "@/features/database/react";
import { EditDesignScreen } from "@/features/designs/react";
import { trashDesign } from "@/features/trash";

export default function EditDesignRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const database = useDatabase();
  const moveToTrash = (designId: string, now: number) => trashDesign(database, designId, now);

  return <EditDesignScreen designId={id} moveToTrash={moveToTrash} />;
}
