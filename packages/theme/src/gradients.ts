export const ACCENT_GRADIENT = ['#FF9A45', '#FF7A0F', '#E8650A'] as const;
export const ACCENT_GRADIENT_PRESSED = ['#FF8A2A', '#E8650A', '#D45A05'] as const;
export const PRIMARY_GLOW_FILL = '#E8650A';

export const TEAL_GRADIENT = ['#2CCACF', '#01B4BA', '#009CA2'] as const;
export const TEAL_GRADIENT_PRESSED = ['#01B4BA', '#009CA2', '#008A8F'] as const;
/** @deprecated Use {@link SECONDARY_GLOW_FILL}. */
export const TEAL_GLOW_FILL = '#009CA2';
export const SECONDARY_GLOW_FILL = '#009CA2';

export const DESTRUCTIVE_GRADIENT = ['#F27377', '#E5484D', '#CC3A3F'] as const;
export const DESTRUCTIVE_GRADIENT_PRESSED = ['#E5484D', '#CC3A3F', '#B23236'] as const;
export const DESTRUCTIVE_GLOW_FILL = '#CC3A3F';
/** @deprecated Flat mid-red — prefer {@link DESTRUCTIVE_GRADIENT} / {@link DESTRUCTIVE_GLOW_FILL}. */
export const DESTRUCTIVE_FILL = '#E5484D';

/** Medium navy (~10% lighter toward white) — Assign Scorer / navy CTAs. */
export const NAVY_GRADIENT = ['#4E83AB', '#39709A', '#2C6089'] as const;
export const NAVY_GRADIENT_PRESSED = ['#39709A', '#2C6089', '#1F5079'] as const;
export const NAVY_GLOW_FILL = '#2C6089';

/** CSS linear-gradient strings (vertical) for web-admin. */
export const gradientCss = {
  primary: 'linear-gradient(to bottom, #FF9A45, #FF7A0F, #E8650A)',
  primaryPressed: 'linear-gradient(to bottom, #FF8A2A, #E8650A, #D45A05)',
  secondary: 'linear-gradient(to bottom, #2CCACF, #01B4BA, #009CA2)',
  secondaryPressed: 'linear-gradient(to bottom, #01B4BA, #009CA2, #008A8F)',
  destructive: 'linear-gradient(to bottom, #F27377, #E5484D, #CC3A3F)',
  destructivePressed: 'linear-gradient(to bottom, #E5484D, #CC3A3F, #B23236)',
  navy: 'linear-gradient(to bottom, #4E83AB, #39709A, #2C6089)',
  navyPressed: 'linear-gradient(to bottom, #39709A, #2C6089, #1F5079)',
} as const;
