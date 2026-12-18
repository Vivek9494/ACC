import type { Request } from 'express';

/** First value of a request header (Express may give string | string[]). */
export function headerValue(req: Request, name: string): string | undefined {
  const raw = req.headers[name];
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

export type ClientAppMeta = {
  appVersion: string;
  platform: string;
};

/** Identity headers from createApiClient — unknown when an old client omits them. */
export function clientAppMeta(req: Request): ClientAppMeta {
  return {
    appVersion: headerValue(req, 'x-app-version') ?? 'unknown',
    platform: headerValue(req, 'x-app-platform') ?? 'unknown',
  };
}

export function formatClientAppMeta(meta: ClientAppMeta): string {
  return `app=${meta.appVersion} platform=${meta.platform}`;
}
