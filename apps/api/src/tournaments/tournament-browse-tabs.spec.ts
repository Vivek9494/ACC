import {
  getTournamentListBucket,
  TournamentDisplayStatus,
  visibleTournamentBrowseTabs,
  type TournamentBrowseEntry,
  type TournamentSummary,
} from '@acc/types';

function entry(
  partial: Partial<TournamentSummary> & Pick<TournamentSummary, 'id' | 'startAt' | 'endAt'>,
  cancelled = false,
): TournamentBrowseEntry {
  return {
    tournament: {
      name: partial.id,
      year: 2026,
      ballType: 'TENNIS',
      type: 'CENTER',
      state: 'NEW',
      provinceId: null,
      timezone: 'America/Toronto',
      displayStatus: TournamentDisplayStatus.Live,
      scopeDisplay: { kind: 'centers', centerIds: [], centerNames: [] },
      teamCount: 0,
      ...partial,
    } as TournamentSummary,
    cancelled,
    permissions: { canEdit: false, canDelete: false, canManageCenterPlayers: false },
  };
}

describe('getTournamentListBucket', () => {
  it('buckets upcoming before the venue-local start date', () => {
    // Freeze "today" so startAt tomorrow is Upcoming.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-14T16:00:00.000Z'));
    expect(
      getTournamentListBucket(
        entry({
          id: 'u',
          startAt: '2026-06-15T00:00:00.000Z',
          endAt: '2026-06-20T00:00:00.000Z',
        }),
      ),
    ).toBe('upcoming');
    jest.useRealTimers();
  });

  it('buckets cancelled regardless of dates', () => {
    expect(
      getTournamentListBucket(
        entry(
          {
            id: 'c',
            startAt: '2026-06-15T00:00:00.000Z',
            endAt: '2026-06-20T00:00:00.000Z',
          },
          true,
        ),
      ),
    ).toBe('cancelled');
  });
});

describe('visibleTournamentBrowseTabs', () => {
  it('omits cancelled unless includeCancelled and count > 0', () => {
    expect(
      visibleTournamentBrowseTabs(
        { live: 1, upcoming: 0, completed: 2, cancelled: 3 },
        { includeCancelled: false },
      ),
    ).toEqual(['live', 'completed']);
    expect(
      visibleTournamentBrowseTabs(
        { live: 1, upcoming: 0, completed: 2, cancelled: 3 },
        { includeCancelled: true },
      ),
    ).toEqual(['live', 'completed', 'cancelled']);
  });

  it('returns a single completed tab when that is the only bucket', () => {
    expect(
      visibleTournamentBrowseTabs(
        { live: 0, upcoming: 0, completed: 4, cancelled: 0 },
        { includeCancelled: true },
      ),
    ).toEqual(['completed']);
  });
});
