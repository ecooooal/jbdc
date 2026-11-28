import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { useDatabase } from "@/features/database/react";
import { EditDesignScreen } from "@/features/designs/react";
import { trashDesign } from "@/features/trash";

export default function EditDesignRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const database = useDatabase();
  // The route injects the trash write, so the designs package never imports
  // the trash package. The callback's identity is stable for the visit's
  // effects; a new one each render would restart the screen's close listener.
  const moveToTrash = useCallback(
    (designId: string, now: number) => trashDesign(database, designId, now),
    [database],
  );

  return <EditDesignScreen designId={id} moveToTrash={moveToTrash} />;
}
