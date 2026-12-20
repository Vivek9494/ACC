/** Shared keypad + recent-ball chip colors (Live Scoring Assistant) — brand tokens only. */
export const SCORING_KEYPAD_GREY_BG = 'bg-stone-200';
export const SCORING_KEYPAD_GREY_TEXT = 'text-stone-700';

export const SCORING_KEYPAD_RUNS_BG = 'bg-surface-muted';
export const SCORING_KEYPAD_RUNS_TEXT = 'text-text';

export const SCORING_KEYPAD_FOUR_BG = 'bg-secondary';
export const SCORING_KEYPAD_FOUR_TEXT = 'text-text-inverse';

export const SCORING_KEYPAD_SIX_BG = 'bg-gold';
export const SCORING_KEYPAD_SIX_TEXT = 'text-text';

export const SCORING_KEYPAD_WICKET_BG = 'bg-error';
export const SCORING_KEYPAD_WICKET_TEXT = 'text-text-inverse';

export type RecentBallChipVariant = 'grey' | 'runs' | 'four' | 'six' | 'wicket';

export interface RecentBallChipStyle {
  label: string;
  variant: RecentBallChipVariant;
  bgClass: string;
  textClass: string;
}

const VARIANT_STYLES: Record<
  RecentBallChipVariant,
  Pick<RecentBallChipStyle, 'bgClass' | 'textClass'>
> = {
  grey: { bgClass: SCORING_KEYPAD_GREY_BG, textClass: SCORING_KEYPAD_GREY_TEXT },
  runs: { bgClass: SCORING_KEYPAD_RUNS_BG, textClass: SCORING_KEYPAD_RUNS_TEXT },
  four: { bgClass: SCORING_KEYPAD_FOUR_BG, textClass: SCORING_KEYPAD_FOUR_TEXT },
  six: { bgClass: SCORING_KEYPAD_SIX_BG, textClass: SCORING_KEYPAD_SIX_TEXT },
  wicket: { bgClass: SCORING_KEYPAD_WICKET_BG, textClass: SCORING_KEYPAD_WICKET_TEXT },
};

/** True when an engine timeline / over-strip code represents a wicket. */
export function isWicketBallCode(code: string): boolean {
  return code === 'W' || code.endsWith('+W');
}

/**
 * One lowercase chip format for extras: "wd+2", "nb+4", "nb+1lb", "nb+2b", "lb+2", "b+2",
 * "pen+5", "bonus+2". Engine codes stay as they are (the overlay parses them).
 */
export function extrasChipLabel(code: string): string {
  const nbExtras = /^(\d+)(Lb|B)\+Nb$/.exec(code);
  if (nbExtras) {
    const [, runs = '', kind = ''] = nbExtras;
    return `nb+${runs}${kind.toLowerCase()}`;
  }
  const byes = /^(Lb|B)(\d+)$/.exec(code);
  if (byes) {
    const [, kind = '', runs = ''] = byes;
    return runs === '1' ? kind.toLowerCase() : `${kind.toLowerCase()}+${runs}`;
  }
  if (/^(Wd|Nb|Pen)([+-]\d+)?$/.test(code)) return code.toLowerCase();
  return code;
}

/** Maps an engine timeline code to a compact chip label + keypad-matched colors. */
export function recentBallChipStyle(code: string, isWicket: boolean): RecentBallChipStyle {
  if (isWicket || isWicketBallCode(code)) {
    const label = isWicketBallCode(code)
      ? code.replace(/^(.+)\+W$/, (_, extras: string) => `${extrasChipLabel(extras)}+W`)
      : 'W';
    return { label, variant: 'wicket', ...VARIANT_STYLES.wicket };
  }
  if (code === '·' || code === '0') {
    return { label: '.', variant: 'grey', ...VARIANT_STYLES.grey };
  }
  if (code === '4') {
    return { label: '4', variant: 'four', ...VARIANT_STYLES.four };
  }
  if (code === '6') {
    return { label: '6', variant: 'six', ...VARIANT_STYLES.six };
  }
  if (code === '1' || code === '2' || code === '3') {
    return { label: code, variant: 'runs', ...VARIANT_STYLES.runs };
  }
  if (code === 'Drop') {
    return { label: 'drop', variant: 'grey', ...VARIANT_STYLES.grey };
  }

  return { label: extrasChipLabel(code), variant: 'grey', ...VARIANT_STYLES.grey };
}
