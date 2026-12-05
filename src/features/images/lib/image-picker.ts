/**
 * The Image picker port: the system's way of choosing image files. The app
 * adapter opens the camera or the library it is asked for; a suite answers
 * whatever files it needs to. The port knows nothing of kinds, because choosing
 * the stage is choosing the kind: the caller attaches what came back to the
 * stage it named. It knows the source, because the surface owns the choice of
 * one and the adapter only opens it.
 */

/** Where the files come from: the camera, or the photo library. */
export type ImageSource = "camera" | "library";

/** What one trip to the picker produced. */
export type ImagePickResult =
  { kind: "picked"; sourcePaths: readonly string[] } | { kind: "cancelled" } | { kind: "denied" };

export interface ImagePicker {
  /**
   * Opens the source the caller named and answers what happened: the files the
   * owner picked, the fact they backed out, or a permission the system refused.
   * A denial is not a cancel, because only one of them is worth telling the
   * owner about.
   */
  pick(source: ImageSource): Promise<ImagePickResult>;
}
