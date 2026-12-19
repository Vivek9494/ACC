const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Practice tooling may only touch a local database/cache. Returns the reason a
 * connection string is refused, or null when it is a local, non-production target.
 */
export function practiceTargetRefusal(
  label: string,
  connectionString: string | undefined,
  nodeEnv: string | undefined,
): string | null {
  if (nodeEnv === 'production') {
    return 'NODE_ENV is production';
  }
  if (!connectionString) {
    return `${label} is not set`;
  }
  let host: string;
  try {
    host = new URL(connectionString).hostname.toLowerCase();
  } catch {
    return `${label} is not a valid URL`;
  }
  if (/rlwy|railway/i.test(connectionString)) {
    return `${label} points at Railway (${host})`;
  }
  if (!LOCAL_HOSTS.has(host)) {
    return `${label} host "${host}" is not local`;
  }
  return null;
}
