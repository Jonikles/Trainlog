import { useEffect, useState } from 'react';

/**
 * Ask the browser to keep this app's data even when the phone runs low on
 * space. Without it, browsers may clear IndexedDB for sites that aren't used
 * for a while. Installed apps (added to the home screen) are usually granted
 * this automatically. Safe to call on every start.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** Whether the browser has promised to keep the data (undefined while checking or unsupported) */
export function useStoragePersisted(): boolean | undefined {
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    navigator.storage?.persisted?.().then(
      (p) => { if (!cancelled) setPersisted(p); },
      () => {},
    );
    return () => { cancelled = true; };
  }, []);
  return persisted;
}
