/**
 * Join defined string parts with a separator. Skips null, undefined, and
 * blank/whitespace-only values so callers never render "undefined" / "null".
 */
export function joinDefined(
  parts: ReadonlyArray<string | null | undefined>,
  separator: string,
): string {
  return parts
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part.length > 0)
    .join(separator);
}
