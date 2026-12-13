/**
 * Soft pastel gradients for tournament / career stat cards.
 * Each colour owns a matching glow so cards never use grey/black shadows.
 */

export type StatCardPaletteId =
  | 'coral'
  | 'orange'
  | 'amber'
  | 'green'
  | 'teal'
  | 'blue'
  | 'purple'
  | 'pink';

export interface StatCardPalette {
  id: StatCardPaletteId;
  /** Vertical gradient stops (top → bottom). */
  fill: readonly [string, string];
  border: string;
  /** Dark text for value / title. */
  text: string;
  /** Soft glow under the card (`rgba(...)`). */
  glow: string;
  /** Solid hue for legacy shadowColor fallback. */
  glowHue: string;
}

export const STAT_CARD_PALETTE: readonly StatCardPalette[] = [
  {
    id: 'coral',
    fill: ['#FFF1EF', '#FFD9D4'],
    border: '#FFCBC5',
    text: '#C2413A',
    glow: 'rgba(242, 92, 84, 0.22)',
    glowHue: '#F25C54',
  },
  {
    id: 'orange',
    fill: ['#FFF4E8', '#FFE0C2'],
    border: '#FFD2AE',
    text: '#C85A00',
    glow: 'rgba(255, 122, 15, 0.22)',
    glowHue: '#FF7A0F',
  },
  {
    id: 'amber',
    fill: ['#FFF9E0', '#FFEDB0'],
    border: '#FFE08A',
    text: '#8A6400',
    glow: 'rgba(245, 180, 0, 0.22)',
    glowHue: '#F5B400',
  },
  {
    id: 'green',
    fill: ['#EAF9F1', '#CDF1DD'],
    border: '#B9E9CF',
    text: '#17804D',
    glow: 'rgba(32, 178, 107, 0.20)',
    glowHue: '#20B26B',
  },
  {
    id: 'teal',
    fill: ['#E6F8F8', '#C9EEEF'],
    border: '#B3E6E8',
    text: '#00858A',
    glow: 'rgba(1, 180, 186, 0.20)',
    glowHue: '#01B4BA',
  },
  {
    id: 'blue',
    fill: ['#EAF1FE', '#D3E2FC'],
    border: '#BFD4FA',
    text: '#2F5FD0',
    glow: 'rgba(47, 111, 228, 0.20)',
    glowHue: '#2F6FE4',
  },
  {
    id: 'purple',
    fill: ['#F2EFFF', '#DED8FF'],
    border: '#D2CBFF',
    text: '#5240C7',
    glow: 'rgba(108, 92, 231, 0.22)',
    glowHue: '#6C5CE7',
  },
  {
    id: 'pink',
    fill: ['#FFEFF4', '#FFD6E2'],
    border: '#FFC4D5',
    text: '#C23A6B',
    glow: 'rgba(232, 71, 120, 0.20)',
    glowHue: '#E84778',
  },
] as const;

const PALETTE_BY_ID: Record<StatCardPaletteId, StatCardPalette> = Object.fromEntries(
  STAT_CARD_PALETTE.map((entry) => [entry.id, entry]),
) as Record<StatCardPaletteId, StatCardPalette>;

/**
 * Fixed colour per known stat key — same stat always gets the same colour.
 * Keys cover tournament aggregates and common leaderboard / career labels.
 */
const STAT_KEY_PALETTE: Record<string, StatCardPaletteId> = {
  totalRuns: 'orange',
  mostRuns: 'orange',
  runs: 'orange',
  totalWickets: 'purple',
  mostWickets: 'purple',
  wickets: 'purple',
  highestScore: 'coral',
  hundreds: 'coral',
  bestBowling: 'teal',
  fifers: 'teal',
  sixes: 'green',
  mostSixes: 'green',
  fours: 'blue',
  mostFours: 'blue',
  bestStrikeRate: 'amber',
  strikeRate: 'amber',
  fifties: 'amber',
  bestEconomy: 'pink',
  economy: 'pink',
  average: 'blue',
  matches: 'teal',
  catches: 'green',
  stumpings: 'purple',
};

/**
 * Resolve a palette for each stat key in display order.
 * Mapped keys keep their fixed colour when free; otherwise the next unused
 * palette colour is used. Left-neighbour colours are avoided in a 2-column grid.
 */
export function assignStatCardPalettes(statKeys: readonly string[]): StatCardPalette[] {
  const used = new Set<StatCardPaletteId>();
  const assigned: StatCardPalette[] = [];
  let cursor = 0;

  function nextUnused(avoid?: StatCardPaletteId): StatCardPalette {
    for (let n = 0; n < STAT_CARD_PALETTE.length; n += 1) {
      const candidate = STAT_CARD_PALETTE[(cursor + n) % STAT_CARD_PALETTE.length];
      if (used.has(candidate.id)) {
        continue;
      }
      if (avoid != null && candidate.id === avoid) {
        continue;
      }
      cursor = (cursor + n + 1) % STAT_CARD_PALETTE.length;
      used.add(candidate.id);
      return candidate;
    }
    for (const candidate of STAT_CARD_PALETTE) {
      if (avoid != null && candidate.id === avoid) {
        continue;
      }
      return candidate;
    }
    return STAT_CARD_PALETTE[0];
  }

  for (let i = 0; i < statKeys.length; i += 1) {
    const leftNeighbor = i % 2 === 1 ? assigned[i - 1]?.id : undefined;
    const fixedId = STAT_KEY_PALETTE[statKeys[i]];

    if (fixedId != null && !used.has(fixedId) && fixedId !== leftNeighbor) {
      used.add(fixedId);
      assigned.push(PALETTE_BY_ID[fixedId]);
      continue;
    }

    assigned.push(nextUnused(leftNeighbor));
  }

  return assigned;
}

/** Soft matching glow for a stat card (RN 0.76+ `boxShadow`). */
export function statCardGlowStyle(palette: StatCardPalette): { boxShadow: string } {
  return {
    boxShadow: `0px 10px 22px -10px ${palette.glow}`,
  };
}
