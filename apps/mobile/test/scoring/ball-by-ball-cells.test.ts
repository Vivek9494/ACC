import {
  extrasCellLabel,
  runsCellLabel,
} from '../../src/components/scoring/cockpit/BallByBallPanel';

describe('Ball-by-Ball cells', () => {
  it('marks extras and events, leaves plain runs and bare wickets blank', () => {
    expect(extrasCellLabel('Nb+4')).toBe('nb+4');
    expect(extrasCellLabel('Wd')).toBe('wd');
    expect(extrasCellLabel('Wd+W')).toBe('wd');
    expect(extrasCellLabel('Drop')).toBe('drop');
    expect(extrasCellLabel('bonus+2')).toBe('bonus+2');
    expect(extrasCellLabel('pen+5')).toBe('pen+5');
    for (const code of ['·', '1', '4', 'W', '2+W']) expect(extrasCellLabel(code)).toBe('');
  });

  it('shows the runs of every ball, never "—", and nothing for non-ball events', () => {
    expect(runsCellLabel({ code: 'Nb+4', runs: 5 })).toBe('5');
    expect(runsCellLabel({ code: '·', runs: 0 })).toBe('0');
    expect(runsCellLabel({ code: 'Drop', runs: 0 })).toBe('');
  });
});
