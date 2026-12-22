import type { RegistrationSummary } from '@acc/types';

export const RankingSort = {
  Default: 'DEFAULT',
  TopFirst: 'TOP_FIRST',
  LowestFirst: 'LOWEST_FIRST',
} as const;
export type RankingSort = (typeof RankingSort)[keyof typeof RankingSort];

export const RankBasis = {
  Overall: 'OVERALL',
  Batting: 'BATTING',
  Bowling: 'BOWLING',
  AllRounder: 'ALL_ROUNDER',
} as const;
export type RankBasis = (typeof RankBasis)[keyof typeof RankBasis];

export type RatingKey = 'bat' | 'bowl' | 'field';

export const RANK_BASIS: Record<
  RankBasis,
  {
    /** Chip label in the sheet. */
    label: string;
    /** "Ranked by …" in the summary line. */
    summary: string;
    ratings: readonly RatingKey[];
  }
> = {
  OVERALL: { label: 'All Players', summary: 'Overall', ratings: ['bat', 'bowl', 'field'] },
  BATTING: { label: 'Batsman', summary: 'Batting', ratings: ['bat'] },
  BOWLING: { label: 'Bowler', summary: 'Bowling', ratings: ['bowl'] },
  ALL_ROUNDER: { label: 'All-Rounder', summary: 'All-Rounder', ratings: ['bat', 'bowl'] },
};

export const RANK_BASIS_ORDER: readonly RankBasis[] = [
  RankBasis.Overall,
  RankBasis.Batting,
  RankBasis.Bowling,
  RankBasis.AllRounder,
];

/** e.g. "BAT + BOWL" for the sort section label. */
export function rankBasisRatingsLabel(basis: RankBasis): string {
  return RANK_BASIS[basis].ratings.map((key) => key.toUpperCase()).join(' + ');
}

export interface RegisteredPlayerSheetFilters {
  centerId: string | null;
  basis: RankBasis;
  sort: RankingSort;
}

export const DEFAULT_REGISTERED_PLAYER_FILTERS: RegisteredPlayerSheetFilters = {
  centerId: null,
  basis: RankBasis.Overall,
  sort: RankingSort.Default,
};

/** Basis alone changes nothing while sort is Default. */
export function registeredPlayerFiltersAreDefault(filters: RegisteredPlayerSheetFilters): boolean {
  return filters.centerId === null && filters.sort === RankingSort.Default;
}

type RatedPlayer = Pick<
  RegistrationSummary,
  'firstName' | 'lastName' | 'battingRating' | 'bowlingRating' | 'fieldingRating'
>;

/** Missing ratings count as 0. */
export function rankingScore(player: RatedPlayer, basis: RankBasis): number {
  const values: Record<RatingKey, number> = {
    bat: player.battingRating ?? 0,
    bowl: player.bowlingRating ?? 0,
    field: player.fieldingRating ?? 0,
  };
  return RANK_BASIS[basis].ratings.reduce((sum, key) => sum + values[key], 0);
}

/** Ties break by name A→Z in both directions. */
export function compareByRanking(
  a: RatedPlayer,
  b: RatedPlayer,
  basis: RankBasis,
  sort: Exclude<RankingSort, typeof RankingSort.Default>,
): number {
  const diff = rankingScore(a, basis) - rankingScore(b, basis);
  return (
    (sort === RankingSort.TopFirst ? -diff : diff) ||
    `${a.firstName} ${a.lastName}`.trim().localeCompare(`${b.firstName} ${b.lastName}`.trim())
  );
}
