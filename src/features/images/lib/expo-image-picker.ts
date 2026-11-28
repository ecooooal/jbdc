import * as ExpoImagePicker from "expo-image-picker";
import type { ImagePicker, ImagePickResult } from "./image-picker";

/**
 * The picked files, or the fact the owner backed out of the system picker. A
 * success carrying no files is a cancel: nothing was chosen, so there is
 * nothing to report as an attach.
 */
function pickResultOf(result: ExpoImagePicker.ImagePickerResult): ImagePickResult {
  return result.canceled || result.assets.length === 0
    ? { kind: "cancelled" }
    : { kind: "picked", sourcePaths: result.assets.map((asset) => asset.uri) };
}

/**
 * The app adapter for the Image picker port: the system picker for the source
 * the caller named — the camera, or the multi-select library. Mechanical — it
 * asks for the camera's permission and answers what happened. A refused
 * permission is a denial, not a cancel, so the caller can tell the owner. The
 * source and the kind are the caller's, so the picker asks for neither.
 */
export function createExpoImagePicker(): ImagePicker {
  return {
    async pick(source) {
      if (source === "camera") {
        const permission = await ExpoImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) return { kind: "denied" };

        const result = await ExpoImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 1,
        });

        return pickResultOf(result);
      }

      // The library picker needs no permission of its own; iOS asks when an
      // original has to be downloaded, using the configured string.
      const result = await ExpoImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: 0,
        quality: 1,
      });

      return pickResultOf(result);
    },
  };
}
