/** Small things the phone remembers. Private browsing can refuse storage, so nothing may depend on it. */
export type Saved = 'token' | 'name' | 'passphrase' | 'room' | 'knock' | 'banter' | 'hintSeen';

export function load(key: Saved): string | null {
  try {
    return localStorage.getItem(`pirate-lord.${key}`);
  } catch {
    return null;
  }
}

export function save(key: Saved, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(`pirate-lord.${key}`);
    else localStorage.setItem(`pirate-lord.${key}`, value);
  } catch {
    // Tapping your name again still works.
  }
}
