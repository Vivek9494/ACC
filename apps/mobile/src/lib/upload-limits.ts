import type { UploadLimits } from '@acc/types';
import { defaultUploadLimits } from '@acc/types';

import { getUploadLimits as fetchUploadLimits } from '@acc/api-client';

let cached: UploadLimits | null = null;
let inflight: Promise<UploadLimits> | null = null;

/** Fetch upload limits from the server (cached until invalidated). Falls back to defaults on network failure. */
export async function getUploadLimits(): Promise<UploadLimits> {
  if (cached) {
    return cached;
  }
  if (!inflight) {
    inflight = fetchUploadLimits()
      .then((limits) => {
        cached = limits;
        return limits;
      })
      .catch(() => {
        const defaults = defaultUploadLimits();
        cached = defaults;
        return defaults;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Clear cache after admin updates settings or on explicit refresh. */
export function invalidateUploadLimitsCache(): void {
  cached = null;
  inflight = null;
}

export function videoUploadMaxBytes(limits: UploadLimits = defaultUploadLimits()): number {
  return limits.videoUploadMaxMb * 1024 * 1024;
}

export function imageUploadMaxBytes(limits: UploadLimits = defaultUploadLimits()): number {
  return limits.imageUploadMaxMb * 1024 * 1024;
}
