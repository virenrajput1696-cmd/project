import { GradeLevel, ProficiencyLevel, StudentProfile } from '../types';

const STORAGE_KEY = 'papervault_student_profile_v1';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createNewProfile(
  name: string,
  email: string,
  defaultGrade: GradeLevel = 10,
  defaultLevel: ProficiencyLevel = 'intermediate'
): StudentProfile {
  const now = new Date().toISOString();
  const today = getTodayDateKey();
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    joinedAt: now,
    lastSavedAt: now,
    defaultGrade,
    defaultLevel,
    subjectPreferences: {},
    flaggedChapters: [],
    understoodChapters: [],
    chapterNotes: {},
    chapterChats: {},
    dailyChallenges: {},
    paperInsightsCache: {},
    streakDays: 1,
    lastActiveDate: today,
  };
}

export function loadLocalProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentProfile;
    if (!parsed || !parsed.email || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: StudentProfile): StudentProfile {
  const updated: StudentProfile = {
    ...profile,
    lastSavedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota issues gracefully
  }
  return updated;
}

export function clearLocalProfile(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export async function saveProfileToServer(profile: StudentProfile): Promise<{ ok: boolean; savedAt?: string; error?: string }> {
  try {
    const res = await fetch('/api/student/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data.error || 'Failed to save to server.' };
    }
    return { ok: true, savedAt: data.savedAt };
  } catch {
    return { ok: false, error: 'Network error while saving.' };
  }
}

export async function loadProfileFromServer(email: string): Promise<StudentProfile | null> {
  try {
    const res = await fetch(`/api/student/load?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.profile ?? null;
  } catch {
    return null;
  }
}

export function flushProfileOnUnload(profile: StudentProfile): void {
  saveLocalProfile(profile);
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify({ profile })], { type: 'application/json' });
      navigator.sendBeacon('/api/student/save', blob);
    }
  } catch {
    // Local storage already persisted synchronously
  }
}
