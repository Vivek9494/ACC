/**
 * Resolves the API base URL for REST and Socket.IO clients.
 * Production builds must set EXPO_PUBLIC_API_URL at build time (Netlify env).
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, '');
  }

  if (__DEV__) {
    return 'http://localhost:3001';
  }

  throw new Error(
    'EXPO_PUBLIC_API_URL is not set. Set it in the Netlify build environment (apps/cockpit/netlify.toml).',
  );
}

export const API_BASE_URL = resolveApiBaseUrl();
