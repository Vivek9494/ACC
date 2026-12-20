import { isLegacyMobilePath } from '../../src/lib/legacy-paths';

describe('isLegacyMobilePath', () => {
  it.each([
    '/admin/users',
    '/captain',
    '/center-sevak/tournaments/1',
    '/club-manager/stats',
    '/home/matches',
    '/tournaments/abc/fees',
    '/registrations/t1/queue',
    '/signup',
    '/guest/tournaments',
    '/matches/m1',
    '/matches/m1/scorecard',
  ])('%s is an old mobile path', (path) => {
    expect(isLegacyMobilePath(path)).toBe(true);
  });

  it.each(['/', '/nope', '/overlay/x', '/login-typo'])('%s is just unknown', (path) => {
    expect(isLegacyMobilePath(path)).toBe(false);
  });
});
