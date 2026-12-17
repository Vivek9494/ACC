import { describe, expect, it } from 'vitest';

import { ballChipStyle, buildBallByBallOverRows } from './scorecard-ball-chips';

describe('ballChipStyle', () => {
  it('maps boundaries, wickets and extras to the tint tones', () => {
    expect(ballChipStyle('4', false).tone).toBe('four');
    expect(ballChipStyle('6', false).tone).toBe('six');
    expect(ballChipStyle('W', true).tone).toBe('wicket');
    expect(ballChipStyle('1+W', false).tone).toBe('wicket');
    expect(ballChipStyle('Wd', false).label).toBe('wd');
    expect(ballChipStyle('Wd', false).tone).toBe('extra');
    expect(ballChipStyle('·', false).label).toBe('.');
    expect(ballChipStyle('·', false).tone).toBe('runs');
  });
});

describe('buildBallByBallOverRows', () => {
  it('groups overs oldest-first and tracks the running score', () => {
    const rows = buildBallByBallOverRows([
      {
        sequence: 1,
        overNumber: 1,
        ballNumber: 1,
        label: '1.1',
        code: '1',
        runs: 1,
        isWicket: false,
        isBoundary: false,
        description: '1 run',
        strikerId: 'b1',
        nonStrikerId: 'b2',
        bowlerId: 'bowl1',
      },
      {
        sequence: 2,
        overNumber: 1,
        ballNumber: 2,
        label: '1.2',
        code: 'W',
        runs: 0,
        isWicket: true,
        isBoundary: false,
        description: 'WICKET',
        strikerId: 'b1',
        nonStrikerId: 'b2',
        bowlerId: 'bowl1',
      },
      {
        sequence: 3,
        overNumber: 2,
        ballNumber: 1,
        label: '2.1',
        code: '4',
        runs: 4,
        isWicket: false,
        isBoundary: true,
        description: 'FOUR',
        strikerId: 'b3',
        nonStrikerId: 'b2',
        bowlerId: 'bowl2',
      },
    ]);

    expect(rows).toEqual([
      {
        overNumber: 1,
        bowlerId: 'bowl1',
        runs: 1,
        endScore: '1/1',
        entries: expect.any(Array),
      },
      {
        overNumber: 2,
        bowlerId: 'bowl2',
        runs: 4,
        endScore: '5/1',
        entries: expect.any(Array),
      },
    ]);
    expect(rows[0]?.entries).toHaveLength(2);
    expect(rows[1]?.entries).toHaveLength(1);
  });
});
