/** Shared runtime config for the ACC API client (set via {@link createApiClient}). */

export type AppPlatform = 'ios' | 'android' | 'web' | 'electron';

export type TokenStorage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  clear(key: string): Promise<void>;
};

export type ApiClientConfig = {
  appVersion: string;
  platform: AppPlatform;
  baseUrl?: string;
  tokenStorage?: TokenStorage;
  onUnauthorized: (() => void) | null;
  isDev: boolean;
};

export type CreateApiClientOptions = {
  /** Semver from the app store / Expo `version` (e.g. 1.1.0). */
  appVersion: string;
  platform: AppPlatform;
  /** Required for full REST / Socket.IO client; optional for identity-only. */
  baseUrl?: string;
  /** Key-value async storage for tokens; required for authenticated requests. */
  tokenStorage?: TokenStorage;
  onUnauthorized?: () => void;
  /** Replaces `__DEV__` in moved client code. */
  isDev?: boolean;
};

export type ApiClient = {
  readonly appVersion: string;
  readonly platform: AppPlatform;
  readonly baseUrl?: string;
  /** Headers every request should send for telemetry and undo compat. */
  identityHeaders(): Record<string, string>;
};

let config: ApiClientConfig | null = null;

export function getApiClientConfig(): ApiClientConfig | null {
  return config;
}

export function requireIdentityConfig(): ApiClientConfig {
  if (!config) {
    throw new Error(
      'API client is not configured. Call createApiClient({ appVersion, platform }) first.',
    );
  }
  return config;
}

/** Full client: base URL + token storage must have been provided. */
export function requireFullConfig(): ApiClientConfig & {
  baseUrl: string;
  tokenStorage: TokenStorage;
} {
  const current = requireIdentityConfig();
  if (!current.baseUrl || !current.tokenStorage) {
    throw new Error(
      'API client is not fully configured. Call createApiClient with baseUrl and tokenStorage before using API functions.',
    );
  }
  return current as ApiClientConfig & { baseUrl: string; tokenStorage: TokenStorage };
}

export function isDevMode(): boolean {
  return config?.isDev ?? false;
}

export function getConfiguredBaseUrl(): string {
  return requireFullConfig().baseUrl;
}

export function getTokenStorage(): TokenStorage {
  return requireFullConfig().tokenStorage;
}

export function getUnauthorizedHandler(): (() => void) | null {
  return config?.onUnauthorized ?? null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  if (!config) {
    throw new Error(
      'API client is not configured. Call createApiClient before setUnauthorizedHandler.',
    );
  }
  config.onUnauthorized = handler;
}

function warnIfApiBaseUrlLooksMalformed(url: string, isDev: boolean): void {
  if (!isDev) {
    return;
  }
  try {
    const parsed = new URL(url);
    const lastLabel = parsed.hostname.split('.').pop() ?? '';
    if (/^\d{4,5}$/.test(lastLabel) && !parsed.port) {
      console.warn(
        `[ACC] EXPO_PUBLIC_API_URL looks malformed (${url}). Use a colon before the port, e.g. http://192.168.x.x:3001`,
      );
    }
  } catch {
    console.warn(`[ACC] EXPO_PUBLIC_API_URL is not a valid URL: ${url}`);
  }
}

/**
 * Factory for per-app API identity (and optional full client wiring).
 * Sets a module singleton used by api / session / live-socket.
 * Identity-only callers (e.g. web-admin) may omit `tokenStorage` / `baseUrl`.
 */
export function createApiClient(opts: CreateApiClientOptions): ApiClient {
  const { appVersion, platform, baseUrl, tokenStorage, onUnauthorized, isDev } = opts;
  const resolvedIsDev = isDev ?? false;

  config = {
    appVersion,
    platform,
    baseUrl: baseUrl?.replace(/\/$/, ''),
    tokenStorage,
    onUnauthorized: onUnauthorized ?? config?.onUnauthorized ?? null,
    isDev: resolvedIsDev,
  };

  if (config.baseUrl) {
    warnIfApiBaseUrlLooksMalformed(config.baseUrl, resolvedIsDev);
  }

  return {
    appVersion,
    platform,
    baseUrl: config.baseUrl,
    identityHeaders(): Record<string, string> {
      const current = requireIdentityConfig();
      return {
        'x-app-version': current.appVersion,
        'x-app-platform': current.platform,
      };
    },
  };
}
