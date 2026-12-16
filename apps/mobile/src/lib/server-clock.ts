/**
 * Approximate server wall-clock via HTTP `Date` response headers.
 * When no header has been seen yet, falls back to device time.
 */

let offsetMs = 0;
let hasServerSample = false;

/** Record skew from a response `Date` header (RFC 7231). */
export function noteServerDateHeader(dateHeader: string | null | undefined): void {
  if (dateHeader == null || dateHeader.trim().length === 0) {
    return;
  }
  const serverMs = Date.parse(dateHeader);
  if (!Number.isFinite(serverMs)) {
    return;
  }
  offsetMs = serverMs - Date.now();
  hasServerSample = true;
}

/** True once at least one API response contributed a parseable `Date` header. */
export function hasServerClockSample(): boolean {
  return hasServerSample;
}

/** Current instant in ms — server-adjusted when a sample exists. */
export function nowMs(): number {
  return Date.now() + (hasServerSample ? offsetMs : 0);
}

/** Current instant as a Date — server-adjusted when a sample exists. */
export function nowDate(): Date {
  return new Date(nowMs());
}
