import {
  compareByRanking,
  DEFAULT_REGISTERED_PLAYER_FILTERS,
  RankBasis,
  RankingSort,
  rankingScore,
  registeredPlayerFiltersAreDefault,
} from '../../src/components/tournament/registered-player-filters';

function player(
  firstName: string,
  battingRating: number | null,
  bowlingRating: number | null,
  fieldingRating: number | null,
) {
  return { firstName, lastName: 'X', battingRating, bowlingRating, fieldingRating };
}

const bhargav = player('Bhargav', 8, 5, 7);
const niravbhai = player('Niravbhai', 3, 7, 8);
const tanmay = player('Tanmay', 7, 5, 7);
const confirmed = [bhargav, niravbhai, tanmay];

function ranked(
  basis: RankBasis,
  sort: typeof RankingSort.TopFirst | typeof RankingSort.LowestFirst,
  rows = confirmed,
): string[] {
  return [...rows].sort((a, b) => compareByRanking(a, b, basis, sort)).map((p) => p.firstName);
}

describe('registered player ranking', () => {
  it.each([
    [RankBasis.Batting, ['Bhargav', 'Tanmay', 'Niravbhai'], ['Niravbhai', 'Tanmay', 'Bhargav']],
    [RankBasis.Bowling, ['Niravbhai', 'Bhargav', 'Tanmay'], ['Bhargav', 'Tanmay', 'Niravbhai']],
    [RankBasis.AllRounder, ['Bhargav', 'Tanmay', 'Niravbhai'], ['Niravbhai', 'Tanmay', 'Bhargav']],
    [RankBasis.Overall, ['Bhargav', 'Tanmay', 'Niravbhai'], ['Niravbhai', 'Tanmay', 'Bhargav']],
  ])('%s ranks every player without hiding any', (basis, topFirst, lowestFirst) => {
    expect(ranked(basis, RankingSort.TopFirst)).toEqual(topFirst);
    expect(ranked(basis, RankingSort.LowestFirst)).toEqual(lowestFirst);
  });

  it('scores by the basis ratings', () => {
    expect(rankingScore(bhargav, RankBasis.Batting)).toBe(8);
    expect(rankingScore(niravbhai, RankBasis.Bowling)).toBe(7);
    expect(rankingScore(tanmay, RankBasis.AllRounder)).toBe(12);
    expect(rankingScore(bhargav, RankBasis.Overall)).toBe(20);
    expect(rankingScore(niravbhai, RankBasis.Overall)).toBe(18);
  });

  it('counts missing ratings as 0', () => {
    const unrated = player('Aarav', null, null, null);
    expect(rankingScore(unrated, RankBasis.Overall)).toBe(0);
    expect(ranked(RankBasis.Batting, RankingSort.TopFirst, [unrated, niravbhai])).toEqual([
      'Niravbhai',
      'Aarav',
    ]);
    expect(ranked(RankBasis.Batting, RankingSort.LowestFirst, [niravbhai, unrated])).toEqual([
      'Aarav',
      'Niravbhai',
    ]);
  });

  it('treats basis alone as default; center or sort are not', () => {
    expect(registeredPlayerFiltersAreDefault(DEFAULT_REGISTERED_PLAYER_FILTERS)).toBe(true);
    expect(
      registeredPlayerFiltersAreDefault({
        ...DEFAULT_REGISTERED_PLAYER_FILTERS,
        basis: RankBasis.Bowling,
      }),
    ).toBe(true);
    expect(
      registeredPlayerFiltersAreDefault({
        ...DEFAULT_REGISTERED_PLAYER_FILTERS,
        sort: RankingSort.TopFirst,
      }),
    ).toBe(false);
    expect(
      registeredPlayerFiltersAreDefault({ ...DEFAULT_REGISTERED_PLAYER_FILTERS, centerId: 'c1' }),
    ).toBe(false);
  });
});
