// The signed-in cache must never become the next account's migration input.
export const migrationKeyPrefix = "vocali:supabase-migration:v1:";
let owner: string | null = null;

/** True once anyone has signed in and synced on this device. */
export function hasSignedInBefore() {
  try {
    return Object.keys(window.localStorage).some((key) =>
      key.startsWith(migrationKeyPrefix),
    );
  } catch {
    return false;
  }
}

export function accountKey(base: string) {
  return owner ? base + ":" + owner : base;
}

export function isCurrentAccount(userId: string) {
  return owner === userId;
}

export function selectAccount(userId: string | null) {
  if (owner === userId) return;
  owner = userId;
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      const storage = window.localStorage;
      const previous = Object.keys(storage).filter(key => key.startsWith(migrationKeyPrefix));
      // Preserve old single-account installs. Never guess who owns a shared cache.
      if (!previous.length || (previous.length === 1 && previous[0] === migrationKeyPrefix + userId)) {
        for (const base of ["vocali:attempts:v1", "vocali:user-preferences:v1"]) {
          const legacy = storage.getItem(base);
          if (legacy && !storage.getItem(accountKey(base))) {
            storage.setItem(accountKey(base), legacy);
            storage.removeItem(base);
          }
        }
      }
    }
  } catch {
    // A full or unavailable cache must not prevent sign-in.
  }
  window.dispatchEvent(new Event("vocali:attempts-changed"));
  window.dispatchEvent(new Event("vocali:user-preferences-changed"));
}
