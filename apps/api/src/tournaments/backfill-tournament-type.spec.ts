import { TournamentType } from '@prisma/client';

import { matchTournamentType } from '../../scripts/backfill-tournament-type';

const apl = { id: 'apl', name: 'APL', provinceId: 'on', centerIds: ['a', 'b'] };

describe('matchTournamentType (backfill)', () => {
  it('matches the single type with the same centre set in the province', () => {
    expect(
      matchTournamentType({ type: TournamentType.APL, provinceId: 'on', centerIds: ['b', 'a'] }, [
        apl,
        { ...apl, id: 'other-prov', provinceId: 'qc' },
        { ...apl, id: 'subset', centerIds: ['a'] },
      ]),
    ).toEqual({ kind: 'matched', id: 'apl', name: 'APL' });
  });

  it('never picks one when several types share the centre set', () => {
    expect(
      matchTournamentType({ type: TournamentType.APL, provinceId: 'on', centerIds: ['a', 'b'] }, [
        apl,
        { ...apl, id: 'apl-2', name: 'APL Copy' },
      ]),
    ).toEqual({ kind: 'ambiguous', names: ['APL', 'APL Copy'] });
  });

  it('reports no match instead of falling back to the APL code', () => {
    expect(
      matchTournamentType({ type: TournamentType.APL, provinceId: 'on', centerIds: ['a', 'c'] }, [apl]),
    ).toEqual({ kind: 'noMatch' });
  });

  it('skips Center-level (Inter-Center / single-centre) tournaments', () => {
    expect(
      matchTournamentType({ type: TournamentType.CENTER, provinceId: 'on', centerIds: ['a', 'b'] }, [apl]),
    ).toEqual({ kind: 'skipped', reason: TournamentType.CENTER });
  });
});
