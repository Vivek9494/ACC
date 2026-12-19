import { createContext, useContext } from 'react';
import type { View } from 'react-native';

export type KeyboardAwareFormScrollContextValue = {
  scrollFieldIntoView: (field: View | null) => void;
};

/** Provided by the app's keyboard-aware form scroll view; TextInput scrolls itself into view on focus. */
export const KeyboardAwareFormScrollContext =
  createContext<KeyboardAwareFormScrollContextValue | null>(null);

export function useKeyboardAwareFormScroll(): KeyboardAwareFormScrollContextValue | null {
  return useContext(KeyboardAwareFormScrollContext);
}
