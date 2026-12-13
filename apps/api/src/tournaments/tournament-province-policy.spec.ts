import {
  canViewTournament,
  isProvinceExempt,
  resolveCreateProvinceId,
  UserRole,
  type AuthUser,
} from '@acc/types';

function viewer(
  overrides: Partial<AuthUser> & Pick<AuthUser, 'id' | 'role'>,
): Pick<AuthUser, 'id' | 'role' | 'provinceId'> {
  return {
    id: overrides.id,
    role: overrides.role,
    provinceId: 'provinceId' in overrides ? (overrides.provinceId ?? null) : 'prov-on',
  };
}

describe('tournament-province-policy', () => {
  describe('isProvinceExempt', () => {
    it('is true only for ADMIN', () => {
      expect(isProvinceExempt({ role: UserRole.Admin })).toBe(true);
      expect(isProvinceExempt({ role: UserRole.ClubManager })).toBe(false);
      expect(isProvinceExempt({ role: UserRole.CenterSevak })).toBe(false);
      expect(isProvinceExempt({ role: UserRole.Player })).toBe(false);
      expect(isProvinceExempt(null)).toBe(false);
      expect(isProvinceExempt(undefined)).toBe(false);
    });
  });

  describe('resolveCreateProvinceId', () => {
    it('uses requested province for ADMIN', () => {
      expect(
        resolveCreateProvinceId(viewer({ id: 'a', role: UserRole.Admin }), 'prov-qc'),
      ).toBe('prov-qc');
    });

    it('rejects ADMIN without requested province', () => {
      expect(() =>
        resolveCreateProvinceId(viewer({ id: 'a', role: UserRole.Admin }), null),
      ).toThrow(/select a province/i);
    });

    it('forces home province for non-admin even when another is requested', () => {
      expect(
        resolveCreateProvinceId(
          viewer({ id: 'cm', role: UserRole.ClubManager, provinceId: 'prov-on' }),
          'prov-qc',
        ),
      ).toBe('prov-on');
    });

    it('rejects non-admin with no home province', () => {
      expect(() =>
        resolveCreateProvinceId(
          viewer({ id: 'p', role: UserRole.Player, provinceId: null }),
          'prov-qc',
        ),
      ).toThrow(/no province/i);
    });
  });

  describe('canViewTournament', () => {
    it('allows guests always', () => {
      expect(
        canViewTournament({
          viewer: null,
          tournament: { provinceId: 'prov-qc' },
          isParticipant: false,
        }),
      ).toBe(true);
    });

    it('allows ADMIN always', () => {
      expect(
        canViewTournament({
          viewer: viewer({ id: 'a', role: UserRole.Admin, provinceId: 'prov-on' }),
          tournament: { provinceId: 'prov-qc' },
          isParticipant: false,
        }),
      ).toBe(true);
    });

    it('allows same province', () => {
      expect(
        canViewTournament({
          viewer: viewer({ id: 'p', role: UserRole.Player, provinceId: 'prov-on' }),
          tournament: { provinceId: 'prov-on' },
          isParticipant: false,
        }),
      ).toBe(true);
    });

    it('allows participant in another province', () => {
      expect(
        canViewTournament({
          viewer: viewer({ id: 'p', role: UserRole.Player, provinceId: 'prov-on' }),
          tournament: { provinceId: 'prov-qc' },
          isParticipant: true,
        }),
      ).toBe(true);
    });

    it('denies non-participant other province', () => {
      expect(
        canViewTournament({
          viewer: viewer({ id: 'p', role: UserRole.Player, provinceId: 'prov-on' }),
          tournament: { provinceId: 'prov-qc' },
          isParticipant: false,
        }),
      ).toBe(false);
    });

    it('denies NULL province unless participant or admin', () => {
      expect(
        canViewTournament({
          viewer: viewer({ id: 'p', role: UserRole.Player, provinceId: 'prov-on' }),
          tournament: { provinceId: null },
          isParticipant: false,
        }),
      ).toBe(false);
      expect(
        canViewTournament({
          viewer: viewer({ id: 'p', role: UserRole.Player, provinceId: 'prov-on' }),
          tournament: { provinceId: null },
          isParticipant: true,
        }),
      ).toBe(true);
    });
  });
});
