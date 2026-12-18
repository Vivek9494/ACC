import { isMediaStorageKey } from '@acc/types';

import { getApiBaseUrl } from '@acc/api-client';

/**
 * Stable object identity for a media URL or storage key — path without signed
 * query params. Used to avoid remounting <Image> when only the presign changes.
 */
export function mediaUrlStorageKey(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }
  if (isMediaStorageKey(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, getApiBaseUrl());
    const path = decodeURIComponent(parsed.pathname).replace(/^\//, '');
    return path.length > 0 ? path : null;
  } catch {
    const withoutQuery = trimmed.split('?')[0]?.trim();
    return withoutQuery && withoutQuery.length > 0 ? withoutQuery : null;
  }
}

/**
 * Dev uploads use PUBLIC_API_URL (often localhost). Rewrite to EXPO_PUBLIC_API_URL so
 * physical devices on the LAN load the same path from the reachable API host.
 */
export function resolveMediaDisplayUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }
  if (isMediaStorageKey(trimmed)) {
    if (__DEV__) {
      console.warn(
        '[media-url] raw S3 storage key passed to Image — API must return a presigned read URL:',
        trimmed,
      );
    }
    return null;
  }
  if (trimmed.startsWith('/')) {
    try {
      return new URL(trimmed, getApiBaseUrl()).toString();
    } catch {
      return trimmed;
    }
  }
  try {
    const media = new URL(trimmed);
    if (media.hostname !== 'localhost' && media.hostname !== '127.0.0.1') {
      return trimmed;
    }
    const api = new URL(getApiBaseUrl());
    media.protocol = api.protocol;
    media.hostname = api.hostname;
    media.port = api.port;
    return media.toString();
  } catch {
    return trimmed;
  }
}
