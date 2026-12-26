'use client';

const SAVED_KEY = 'vidnest_saved_ids';
const HISTORY_KEY = 'vidnest_history_ids';
const VOTES_KEY = 'vidnest_votes';

export type VoteChoice = 'like' | 'dislike' | null;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedVideoIds(): string[] {
  return readJson<string[]>(SAVED_KEY, []);
}

export function toggleSavedVideo(id: string): boolean {
  const current = getSavedVideoIds();
  const exists = current.includes(id);
  const next = exists ? current.filter((item) => item !== id) : [id, ...current];
  writeJson(SAVED_KEY, next);
  return !exists;
}

export function getWatchHistoryIds(): string[] {
  return readJson<string[]>(HISTORY_KEY, []);
}

export function recordWatchHistory(id: string): void {
  const current = getWatchHistoryIds();
  const next = [id, ...current.filter((item) => item !== id)].slice(0, 30);
  writeJson(HISTORY_KEY, next);
}

export function clearWatchHistory(): void {
  writeJson(HISTORY_KEY, []);
}

export function getVideoVote(id: string): VoteChoice {
  const map = readJson<Record<string, VoteChoice>>(VOTES_KEY, {});
  return map[id] ?? null;
}

export function setVideoVote(id: string, vote: VoteChoice): void {
  const map = readJson<Record<string, VoteChoice>>(VOTES_KEY, {});
  if (vote === null) {
    delete map[id];
  } else {
    map[id] = vote;
  }
  writeJson(VOTES_KEY, map);
}
