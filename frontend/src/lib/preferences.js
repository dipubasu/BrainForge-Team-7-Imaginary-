export const PREFS_STORAGE_KEY = 'nagarsetu_preferences_v1';

export const DEFAULT_WARDS = [
  'Lalbagh (Ward 24)',
  'Azimpur (Ward 23)',
  'Dhanmondi (Ward 15)',
  'Mohammadpur (Ward 31)',
  'Mirpur (Ward 10)',
  'Motijheel (Ward 9)',
  'Gulshan (Ward 19)',
  'Uttara (Sector 7)',
];

export const DEFAULT_PREFS = {
  theme: 'light',
  defaultWard: 'Lalbagh (Ward 24)',
  language: 'en',
  defaultMapTone: 'warm',
  alerts: {
    actionNeeded: true,
    statusUpdates: true,
    communityMilestones: true,
  },
};

export function applyTheme(theme = 'light') {
  if (typeof document === 'undefined') return;
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  document.documentElement.style.colorScheme = normalized;
}

export function loadPreferences() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_PREFS;
    }
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);

    return {
      theme: parsed?.theme === 'dark' ? 'dark' : 'light',
      defaultWard:
        typeof parsed?.defaultWard === 'string' && parsed.defaultWard.trim()
          ? parsed.defaultWard.trim()
          : DEFAULT_PREFS.defaultWard,
      language: parsed?.language === 'bn' ? 'bn' : 'en',
      defaultMapTone: parsed?.defaultMapTone === 'crisp' ? 'crisp' : 'warm',
      alerts: {
        actionNeeded: parsed?.alerts?.actionNeeded !== false,
        statusUpdates: parsed?.alerts?.statusUpdates !== false,
        communityMilestones: parsed?.alerts?.communityMilestones !== false,
      },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or restriction errors
  }
}

const DRAFT_KEY_PATTERN = /(nagarsetu.*draft|ns[_-].*draft|^draft_)/i;

export function getLocalDraftKeys() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && DRAFT_KEY_PATTERN.test(k)) {
        keys.push(k);
      }
    }
    return keys;
  } catch {
    return [];
  }
}

export function clearLocalDrafts() {
  const keys = getLocalDraftKeys();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    for (const k of keys) {
      window.localStorage.removeItem(k);
    }
    return keys.length;
  } catch {
    return 0;
  }
}
