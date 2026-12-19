import { currentOverSummary } from '../../src/components/scoring/cockpit/cockpit-stats';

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
