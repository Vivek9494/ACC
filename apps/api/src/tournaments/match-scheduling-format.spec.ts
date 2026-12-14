import {
  BallType,
  getScheduleEntry,
  isMatchSchedulingFormatLocked,
  MatchSchedulingFormat,
} from '@acc/types';

describe('getScheduleEntry', () => {
  it('opens the format sheet when nothing is scheduled', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Tennis,
        matchSchedulingFormat: null,
        activeMatchCount: 0,
        groupCount: 0,
      }),
    ).toEqual({ kind: 'select_format' });
  });

  it('opens the sheet even if Round Robin was pre-selected with no matches', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Tennis,
        matchSchedulingFormat: MatchSchedulingFormat.RoundRobin,
        activeMatchCount: 0,
        groupCount: 0,
      }),
    ).toEqual({ kind: 'select_format' });
  });

  it('skips the sheet for Round Robin with matches', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Tennis,
        matchSchedulingFormat: MatchSchedulingFormat.RoundRobin,
        activeMatchCount: 3,
        groupCount: 0,
      }),
    ).toEqual({ kind: 'open_setup', format: MatchSchedulingFormat.RoundRobin });
  });

  it('skips the sheet for Group Stage + Knockout when groups exist', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Tennis,
        matchSchedulingFormat: MatchSchedulingFormat.GroupStageKnockout,
        activeMatchCount: 0,
        groupCount: 2,
      }),
    ).toEqual({ kind: 'open_setup', format: MatchSchedulingFormat.GroupStageKnockout });
  });

  it('skips the sheet for Manual with matches', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Tennis,
        matchSchedulingFormat: MatchSchedulingFormat.Manual,
        activeMatchCount: 1,
        groupCount: 0,
      }),
    ).toEqual({ kind: 'open_setup', format: MatchSchedulingFormat.Manual });
  });

  it('always opens Manual setup for leather', () => {
    expect(
      getScheduleEntry({
        ballType: BallType.Leather,
        matchSchedulingFormat: null,
        activeMatchCount: 0,
        groupCount: 0,
      }),
    ).toEqual({ kind: 'open_setup', format: MatchSchedulingFormat.Manual });
  });
});

describe('isMatchSchedulingFormatLocked', () => {
  it('locks when matches exist for Round Robin', () => {
    expect(isMatchSchedulingFormatLocked(MatchSchedulingFormat.RoundRobin, 0, 1)).toBe(true);
  });

  it('does not lock Round Robin with no matches', () => {
    expect(isMatchSchedulingFormatLocked(MatchSchedulingFormat.RoundRobin, 0, 0)).toBe(false);
  });
});
