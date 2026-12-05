/**
 * Images — React entry point. Detail composes the gallery from here, and every
 * surface that renders an image reads its URI through the store context; the
 * kinds, the Cover, and the image writes stay on the driver-free side.
 */
export { DesignGallery } from "./components/design-gallery";
export { ImagePickerProvider } from "./lib/image-picker-context";
export { ImageStoreProvider, useImageStore, useImageUri } from "./lib/image-store-context";
