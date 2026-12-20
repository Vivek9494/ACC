import { FakeScoringServer } from '@acc/scoring/testing/fake-scoring-server';
import { MODES, renderScoreScreen } from './score-harness';

describe.each(MODES)('smoke (%s)', (mode) => {
  it('renders the opening state', async () => {
    const d = await renderScoreScreen(mode, new FakeScoringServer());
    expect(d.view()).toMatchObject({
      score: '0/0',
      overs: '0.0',
      striker: 'h1',
      nonStriker: 'h2',
      bowler: 'a1',
    });
  });
});
