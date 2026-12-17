export const PRIMARY_GLOW = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const PRIMARY_GLOW_PRESSED = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

export const SECONDARY_GLOW = {
  shadowColor: '#01B4BA',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const SECONDARY_GLOW_PRESSED = {
  shadowColor: '#01B4BA',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

/** @deprecated Use {@link SECONDARY_GLOW}. */
export const TEAL_GLOW = SECONDARY_GLOW;
/** @deprecated Use {@link SECONDARY_GLOW_PRESSED}. */
export const TEAL_GLOW_PRESSED = SECONDARY_GLOW_PRESSED;

export const TERTIARY_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 8,
  elevation: 2,
} as const;

/** @deprecated Use {@link TERTIARY_SHADOW}. */
export const WHITE_BUTTON_SHADOW = TERTIARY_SHADOW;

export const DESTRUCTIVE_GLOW = {
  shadowColor: '#E5484D',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const DESTRUCTIVE_GLOW_PRESSED = {
  shadowColor: '#E5484D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

export const NAVY_GLOW = {
  shadowColor: '#23608F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.4,
  shadowRadius: 11,
  elevation: 8,
} as const;

export const NAVY_GLOW_PRESSED = {
  shadowColor: '#23608F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 6,
  elevation: 4,
} as const;

/** FAB / compact header icon glow — not the standard CTA. */
export const PRIMARY_GLOW_COMPACT = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.45,
  shadowRadius: 10,
  elevation: 8,
} as const;

/** Chip / segmented control glow — not the standard CTA. */
export const PRIMARY_CHIP_GLOW = {
  shadowColor: '#FF7A0F',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.4,
  shadowRadius: 7,
  elevation: 4,
} as const;

/** @deprecated Use {@link DESTRUCTIVE_GLOW}. */
export const SOFT_PILL_GLOW = DESTRUCTIVE_GLOW;

export const WHITE_ICON_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.08,
  shadowRadius: 6,
  elevation: 2,
} as const;

export const CARD_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 4,
} as const;

export const TAB_BAR_SHADOW = {
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.45,
  shadowRadius: 15,
  elevation: 12,
} as const;

/** Soft card elevation for web (0 6px 18px navy @ 8%). */
export const CARD_SHADOW_CSS = '0 6px 18px rgba(1, 64, 109, 0.08)';

/** CSS box-shadow strings for web-admin CTAs. */
export const glowCss = {
  primary: '0 10px 22px rgba(255, 122, 15, 0.4)',
  primaryPressed: '0 4px 12px rgba(255, 122, 15, 0.3)',
  secondary: '0 10px 22px rgba(1, 180, 186, 0.4)',
  secondaryPressed: '0 4px 12px rgba(1, 180, 186, 0.3)',
  destructive: '0 10px 22px rgba(229, 72, 77, 0.4)',
  destructivePressed: '0 4px 12px rgba(229, 72, 77, 0.3)',
  navy: '0 10px 22px rgba(35, 96, 143, 0.4)',
  navyPressed: '0 4px 12px rgba(35, 96, 143, 0.3)',
  focusRing: '0 0 0 3px rgba(1, 180, 186, 0.35)',
} as const;
