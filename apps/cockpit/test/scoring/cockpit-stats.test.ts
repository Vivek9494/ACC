import type { TimelineEntry } from '@acc/types';

import {
  bowlerFieldTooltip,
  currentOverChips,
  currentOverSummary,
} from '../../src/components/scoring/cockpit/cockpit-stats';

describe('currentOverChips (THIS OVER)', () => {
  const entry = (over: Partial<TimelineEntry>): TimelineEntry => ({
    sequence: 1,
    overNumber: 2,
    ballNumber: 1,
    label: '1.1',
    code: '1',
    runs: 1,
    isWicket: false,
    isBoundary: false,
    description: '1 run',
    strikerId: 's',
    nonStrikerId: 'n',
    bowlerId: 'b',
    ...over,
  });
  const nameOf = (id: string | null): string => (id === 'f1' ? 'Amit Patel' : 'Player');

  it('marks short runs and names the fielder of a drop', () => {
    const chips = currentOverChips(
      {
        legalBalls: 8,
        recentOvers: [{ overNumber: 2, balls: ['1', 'Drop'], runs: 1, wickets: 0 }],
        timeline: [
          entry({ sequence: 1, overNumber: 1, code: '4' }),
          entry({ sequence: 7, runsShort: 1 }),
          entry({ sequence: 8, label: '', code: 'Drop', runs: 0, description: 'Catch dropped' }),
        ],
        droppedCatchEvents: [
          {
            sequence: 8,
            overNumber: 2,
            ballNumber: 1,
            overBallLabel: '1.1',
            batsmanId: 's',
            batsmanRuns: 1,
            batsmanBalls: 1,
            bowlerId: 'b',
            fielderId: 'f1',
          },
        ],
      },
      nameOf,
    );
    expect(chips.map((c) => c.label)).toEqual(['1 sr', 'drop']);
    expect(chips[0]?.title).toBe('1.1: 1 run (1 short)');
    expect(chips[1]?.title).toBe('Dropped by Amit Patel');
  });

  it('is empty at the end of an over', () => {
    expect(
      currentOverChips(
        { legalBalls: 6, recentOvers: [], timeline: [entry({})], droppedCatchEvents: [] },
        nameOf,
      ),
    ).toEqual([]);
  });
});

describe('bowlerFieldTooltip', () => {
  it('adds the Wd / NB figures the compact bowler row leaves out', () => {
    expect(bowlerFieldTooltip('Kiran Iyer', { wides: 2, noBalls: 1 })).toBe(
      'Kiran Iyer · Wd 2 · NB 1',
    );
    expect(bowlerFieldTooltip('Select bowler', undefined)).toBe('Select bowler');
  });
});

function inningsAt(legalBalls: number): Parameters<typeof currentOverSummary>[0] {
  const balls = Array.from({ length: legalBalls % 6 || 6 }, () => '·');
  return {
    legalBalls,
    recentOvers: [{ overNumber: Math.ceil(legalBalls / 6) || 1, balls, runs: 0, wickets: 0 }],
  };
}

describe('currentOverSummary (THIS OVER)', () => {
  it('shows the over in progress', () => {
    expect(currentOverSummary(inningsAt(8))?.balls).toHaveLength(2);
  });

  it('is empty once the sixth legal ball is bowled', () => {
    expect(currentOverSummary(inningsAt(6))).toBeNull();
    expect(currentOverSummary(inningsAt(12))).toBeNull();
  });

  it('keeps a first over of only extras', () => {
    const innings = {
      ...inningsAt(0),
      recentOvers: [{ overNumber: 1, balls: ['Wd'], runs: 1, wickets: 0 }],
    };
    expect(currentOverSummary(innings)?.balls).toEqual(['Wd']);
  });
});
