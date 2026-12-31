export interface SpeedProfile {
  id: string;
  name: string;
  wpm: number;
  isPreset?: boolean;
  createdAt: number;
}

const PROFILES_KEY = 'lexiread_speed_profiles';
const ACTIVE_WPM_KEY = 'lexiread_active_wpm';

export const DEFAULT_PRESETS: SpeedProfile[] = [
  { id: 'preset-slow', name: 'Deep Study', wpm: 130, isPreset: true, createdAt: 0 },
  { id: 'preset-normal', name: 'Comfortable', wpm: 190, isPreset: true, createdAt: 0 },
  { id: 'preset-fast', name: 'Brisk Flow', wpm: 260, isPreset: true, createdAt: 0 },
  { id: 'preset-speed', name: 'Speed Read', wpm: 350, isPreset: true, createdAt: 0 },
];

export function getSavedSpeedProfiles(): SpeedProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSpeedProfile(name: string, wpm: number): SpeedProfile {
  const existing = getSavedSpeedProfiles();
  const profile: SpeedProfile = {
    id: `custom-${Date.now()}`,
    name: name.trim() || `My Pace (${wpm} WPM)`,
    wpm: Math.min(600, Math.max(60, Math.round(wpm))),
    createdAt: Date.now(),
  };
  const updated = [profile, ...existing];
  localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
  localStorage.setItem(ACTIVE_WPM_KEY, String(profile.wpm));
  return profile;
}

export function deleteSpeedProfile(id: string): void {
  const existing = getSavedSpeedProfiles();
  const updated = existing.filter((p) => p.id !== id);
  localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
}

export function getActiveWpm(): number {
  const raw = localStorage.getItem(ACTIVE_WPM_KEY);
  const num = raw ? Number(raw) : 190;
  return Number.isFinite(num) && num >= 60 && num <= 600 ? num : 190;
}

export function setActiveWpm(wpm: number): void {
  localStorage.setItem(ACTIVE_WPM_KEY, String(Math.round(wpm)));
}
