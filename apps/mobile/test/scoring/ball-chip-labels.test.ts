import { recentBallChipStyle } from '@acc/scoring-ui';

describe('ball chip labels (one lowercase format)', () => {
  it.each([
    ['Nb+4', 'nb+4'],
    ['Nb', 'nb'],
    ['1Lb+Nb', 'nb+1lb'],
    ['2B+Nb', 'nb+2b'],
    ['Wd+2', 'wd+2'],
    ['Wd', 'wd'],
    ['Lb2', 'lb+2'],
    ['B1', 'b'],
    ['pen+5', 'pen+5'],
    ['bonus+2', 'bonus+2'],
    ['Drop', 'drop'],
    ['Nb+2+W', 'nb+2+W'],
    ['1Lb+Nb+W', 'nb+1lb+W'],
    ['Wd+W', 'wd+W'],
    ['1+W', '1+W'],
  ])('%s → %s', (code, label) => {
    expect(recentBallChipStyle(code, false).label).toBe(label);
  });
});
