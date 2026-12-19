import { buttonDisabledFill, colors, palette } from './colors';
import { fonts } from './fonts';
import { gradientCss } from './gradients';
import { CARD_SHADOW_CSS, glowCss } from './glows';
import { radius } from './radius';

/** CSS custom properties sourced from theme tokens (web-admin). */
export const cssVarEntries: ReadonlyArray<readonly [string, string]> = [
  ['--color-navy', palette.navy],
  ['--color-navy-secondary', palette.navySecondary],
  ['--color-muted', palette.navyMuted],
  ['--color-navy-tint', palette.navyTint],
  ['--color-teal', palette.teal],
  ['--color-teal-tint', palette.tealTint],
  ['--color-teal-text', palette.tealText],
  ['--color-orange', palette.orange],
  ['--color-orange-tint', palette.orangeTint],
  ['--color-orange-text', palette.orangeText],
  ['--color-orange-border', palette.orangeBorder],
  ['--color-ice', palette.ice],
  ['--color-app-bg', palette.appBg],
  ['--color-border', palette.border],
  ['--color-white', palette.white],
  ['--color-error', palette.error],
  ['--color-red-tint', palette.redTint],
  ['--color-red-border', palette.redBorder],
  ['--color-red-text', palette.redText],
  ['--color-placeholder', colors.placeholder],
  ['--color-text', colors.text],
  ['--color-text-muted', colors.textMuted],
  ['--color-surface', colors.surface],

  ['--grad-primary', gradientCss.primary],
  ['--grad-primary-pressed', gradientCss.primaryPressed],
  ['--grad-secondary', gradientCss.secondary],
  ['--grad-secondary-pressed', gradientCss.secondaryPressed],
  ['--grad-destructive', gradientCss.destructive],
  ['--grad-destructive-pressed', gradientCss.destructivePressed],
  ['--grad-navy', gradientCss.navy],
  ['--grad-navy-pressed', gradientCss.navyPressed],

  ['--glow-primary', glowCss.primary],
  ['--glow-primary-pressed', glowCss.primaryPressed],
  ['--glow-secondary', glowCss.secondary],
  ['--glow-secondary-pressed', glowCss.secondaryPressed],
  ['--glow-destructive', glowCss.destructive],
  ['--glow-destructive-pressed', glowCss.destructivePressed],
  ['--glow-navy', glowCss.navy],
  ['--glow-navy-pressed', glowCss.navyPressed],
  ['--glow-focus', glowCss.focusRing],
  ['--shadow-card', CARD_SHADOW_CSS],

  ['--fill-disabled-primary', buttonDisabledFill.primary],
  ['--fill-disabled-secondary', buttonDisabledFill.secondary],
  ['--fill-disabled-destructive', buttonDisabledFill.destructive],
  ['--fill-disabled-navy', buttonDisabledFill.navy],

  ['--radius', `${radius}px`],
  // Not `--font-sans`: that name belongs to Tailwind's theme, which aliases this var.
  ['--font-brand', `'${fonts.family}', ui-sans-serif, system-ui, sans-serif`],
];

/** Full `:root { … }` block written to `dist/tokens.css` on build. */
export function buildTokensCss(): string {
  const body = cssVarEntries.map(([name, value]) => `  ${name}: ${value};`).join('\n');
  return `/* Generated from @acc/theme — do not edit by hand. */\n:root {\n${body}\n}\n`;
}
