import { useEffect } from "react";

/**
 * The router the Edit suites fake, shared by each suite's `expo-router` mock.
 * A suite's `jest.clearAllMocks()` resets the calls between tests.
 */
export const router = {
  back: jest.fn(),
  push: jest.fn(),
  dismissTo: jest.fn(),
};

/**
 * `useFocusEffect` as its focused mount: the callback runs once after the
 * commit and cleans up on unmount, which is all a suite needs from it.
 */
export function useFocusEffect(callback: () => void | (() => void)): void {
  useEffect(callback, [callback]);
}
