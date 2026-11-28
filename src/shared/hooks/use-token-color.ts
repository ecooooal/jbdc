import { useResolveClassNames } from "uniwind";

/**
 * A token's colour, resolved for a Reanimated interpolation. The theme holds
 * literal hex per appearance, so the resolved value is the string the worklet
 * needs; a class that resolves to anything else is a bug, not a fallback.
 */
export function useTokenColor(className: string): string {
  const { color } = useResolveClassNames(className) as { color?: string };

  if (typeof color !== "string") {
    throw new Error(`No colour resolved for ${className}`);
  }

  return color;
}
