// jsdom has no matchMedia; reanimated reads prefers-reduced-motion at import.
window.matchMedia = (query: string): MediaQueryList => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
});

// Icon fonts load through expo-asset, which has no registry in jsdom.
jest.mock('@expo/vector-icons', () => new Proxy({}, { get: () => (): null => null }));
