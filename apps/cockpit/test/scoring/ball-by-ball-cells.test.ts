import {
  ballMarksLabel,
  ballReference,
  extrasCellLabel,
  runsCellLabel,
} from '../../src/components/scoring/cockpit/BallByBallPanel';

describe('Ball-by-Ball marks and labels', () => {
  it('marks a short run with "sr"', () => {
    expect(ballMarksLabel({ code: '1', runsShort: 1 })).toBe('sr');
    expect(ballMarksLabel({ code: 'Nb+2', runsShort: 1 })).toBe('nb+2 sr');
    expect(ballMarksLabel({ code: '2', runsShort: 0 })).toBe('');
    expect(ballMarksLabel({ code: 'Wd' })).toBe('wd');
  });

  it('names balls by their over.ball, never by a raw id', () => {
    expect(ballReference({ label: '3.4', code: '4', overNumber: 4 })).toBe('ball 3.4');
    expect(ballReference({ label: '', code: 'Wd', overNumber: 4 })).toBe('wd in over 4');
    expect(ballReference({ label: '', code: 'RH', overNumber: null })).toBe('RH');
  });
});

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
