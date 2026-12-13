import {
  matchGuestProvinceFromRegion,
  normalizeProvinceLabel,
} from '@acc/types';

const provinces = [
  { id: 'on', name: 'Ontario' },
  { id: 'qc', name: 'Quebec' },
  { id: 'bc', name: 'British Columbia' },
  { id: 'ab', name: 'Alberta', code: 'AB' },
];

describe('guest province match', () => {
  it('normalizes accents and spaces', () => {
    expect(normalizeProvinceLabel('Qué bec')).toBe('quebec');
  });

  it('matches by code when present', () => {
    expect(matchGuestProvinceFromRegion('AB', provinces)?.id).toBe('ab');
  });

  it('matches by name ignoring case/accents', () => {
    expect(matchGuestProvinceFromRegion('ontario', provinces)?.id).toBe('on');
    expect(matchGuestProvinceFromRegion('Québec', provinces)?.id).toBe('qc');
  });

  it('expands CA region codes to names when catalog has no code', () => {
    expect(matchGuestProvinceFromRegion('ON', provinces)?.id).toBe('on');
    expect(matchGuestProvinceFromRegion('BC', provinces)?.id).toBe('bc');
  });

  it('returns null when unmatched', () => {
    expect(matchGuestProvinceFromRegion('California', provinces)).toBeNull();
    expect(matchGuestProvinceFromRegion('', provinces)).toBeNull();
  });
});
