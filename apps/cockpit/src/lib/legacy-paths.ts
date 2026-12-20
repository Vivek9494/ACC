/**
 * First path segments of the old mobile-web build that used to live on this site (D5).
 * Bookmarks to them go home instead of "Page not found". `/matches/<id>/score` and
 * `/matches` itself are real cockpit routes, so they never reach this check.
 */
const LEGACY_MOBILE_SEGMENTS = new Set([
  'admin',
  'captain',
  'center-sevak',
  'club-manager',
  'home',
  'tournaments',
  'registrations',
  'signup',
  'guest',
  'matches',
  'participation-polls',
  'stats',
  'edit-profile',
  'forced-password-change',
  'geofence-poc',
]);

export function isLegacyMobilePath(pathname: string): boolean {
  const first = pathname.split('/').find((segment) => segment.length > 0);
  return first !== undefined && LEGACY_MOBILE_SEGMENTS.has(first);
}
