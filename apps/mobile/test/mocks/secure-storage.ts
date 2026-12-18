const store = new Map<string, string>();

export async function getSecureItem(key: string): Promise<string | null> {
  return store.get(key) ?? null;
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  store.set(key, value);
}

export async function deleteSecureItem(key: string): Promise<void> {
  store.delete(key);
}

export async function migrateSecureStoreForBackgroundAccess(): Promise<void> {
  // no-op in tests
}

export function resetSecureStorageMock(): void {
  store.clear();
}
