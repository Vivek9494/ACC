import { OVERLAY_THEME_CATALOG, type OverlayThemeKey } from '@acc/types';

export interface MenuItem {
  key: string;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  checked?: boolean;
}

/** Hamburger ▸ Matches. */
export function matchesMenuItems(onStartOver: () => void, onNewMatch: () => void): MenuItem[] {
  return [
    { key: 'start-over', label: 'Start Over', onPress: onStartOver, destructive: true },
    { key: 'new-match', label: 'New Match', onPress: onNewMatch },
  ];
}

/** Hamburger ▸ Overlay. */
export function overlayMenuItems(overlayTheme: OverlayThemeKey): MenuItem[] {
  return OVERLAY_THEME_CATALOG.map((theme) => ({
    key: theme.key,
    label: theme.label,
    // Theming selection is not scoped yet — the item is a placeholder.
    onPress: () => undefined,
    checked: theme.key === overlayTheme,
  }));
}
