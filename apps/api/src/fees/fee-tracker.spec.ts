import {
  BallType,
  FeeStatus,
  TournamentFeesTrackerLayout,
  moveFeeTrackerEntryToPaid,
  type TournamentFeeEntry,
  type TournamentFeesTracker,
} from '@acc/types';

function entry(
  id: string,
  extras: Partial<TournamentFeeEntry> = {},
): TournamentFeeEntry {
  return {
    id,
    registrationId: `reg-${id}`,
    userId: `user-${id}`,
    firstName: 'A',
    lastName: id,
    profilePhotoUrl: null,
    teamId: 'team-1',
    teamName: 'ACC 3',
    centerId: 'center-1',
    centerName: 'Barrie',
    playerType: null,
    cardSubtitle: 'ACC 3',
    amountCents: 5000,
    status: FeeStatus.Pending,
    paidAt: null,
    ...extras,
  };
}

describe('moveFeeTrackerEntryToPaid', () => {
  it('moves a flat unpaid row into paid and recounts', () => {
    const unpaidEntry = entry('fee-1');
    const tracker: TournamentFeesTracker = {
      ballType: BallType.Tennis,
      layout: TournamentFeesTrackerLayout.Flat,
      unpaid: [{ teamId: null, teamName: '', entries: [unpaidEntry] }],
      paid: [],
      paidCount: 0,
      unpaidCount: 1,
    };

    const paidEntry = { ...unpaidEntry, status: FeeStatus.Paid, paidAt: '2026-06-01T00:00:00.000Z' };
    const next = moveFeeTrackerEntryToPaid(tracker, paidEntry);

    expect(next.unpaid).toEqual([]);
    expect(next.unpaidCount).toBe(0);
    expect(next.paidCount).toBe(1);
    expect(next.paid).toEqual([
      { teamId: null, teamName: '', entries: [paidEntry] },
    ]);
  });

  it('appends into the matching team group', () => {
    const unpaidEntry = entry('fee-2', { teamId: 'team-2', teamName: 'ACC 6' });
    const alreadyPaid = entry('fee-paid', {
      teamId: 'team-2',
      teamName: 'ACC 6',
      status: FeeStatus.Paid,
    });
    const tracker: TournamentFeesTracker = {
      ballType: BallType.Leather,
      layout: TournamentFeesTrackerLayout.GroupedByTeam,
      unpaid: [{ teamId: 'team-2', teamName: 'ACC 6', entries: [unpaidEntry] }],
      paid: [{ teamId: 'team-2', teamName: 'ACC 6', entries: [alreadyPaid] }],
      paidCount: 1,
      unpaidCount: 1,
    };

    const paidEntry = { ...unpaidEntry, status: FeeStatus.Paid };
    const next = moveFeeTrackerEntryToPaid(tracker, paidEntry);

    expect(next.unpaid).toEqual([]);
    expect(next.paid).toEqual([
      { teamId: 'team-2', teamName: 'ACC 6', entries: [paidEntry, alreadyPaid] },
    ]);
    expect(next.paidCount).toBe(2);
    expect(next.unpaidCount).toBe(0);
  });
});
