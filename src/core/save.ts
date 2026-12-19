// Progress, stars, best scores and settings in localStorage.
import { TOTAL_LEVELS } from './consts';

export type Quality = 'auto' | 'low' | 'medium' | 'high';
export interface Settings {
  sfx: number; // 0..1
  music: number;
  sfxOn: boolean;
  musicOn: boolean;
  vibration: boolean;
  quality: Quality;
}
const KEY = 'shover-kirot-v1';
const DEFAULTS: Settings = { sfx: 0.8, music: 0.65, sfxOn: true, musicOn: true, vibration: true, quality: 'auto' };

interface SaveData { settings: Settings; stars: number[]; best: number[]; done: boolean[] }

function blank(): SaveData {
  return { settings: { ...DEFAULTS }, stars: Array(TOTAL_LEVELS).fill(0), best: Array(TOTAL_LEVELS).fill(0), done: Array(TOTAL_LEVELS).fill(false) };
}

function load(): SaveData {
  const d = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw);
      Object.assign(d.settings, j.settings || {});
      for (let i = 0; i < TOTAL_LEVELS; i++) {
        d.stars[i] = Math.max(0, Math.min(3, Number(j.stars?.[i]) || 0));
        d.best[i] = Math.max(0, Number(j.best?.[i]) || 0);
        d.done[i] = !!j.done?.[i];
      }
    }
  } catch { /* fresh start */ }
  return d;
}

export const save: SaveData = load();
export const settings = save.settings;

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage blocked */ }
}

export function recordWin(idx: number, stars: number, score: number) {
  save.done[idx] = true;
  save.stars[idx] = Math.max(save.stars[idx], stars);
  save.best[idx] = Math.max(save.best[idx], score);
  persist();
}

/** A level is open when it is the first one or the one before it is done. */
export const isUnlocked = (idx: number) => idx === 0 || save.done[idx - 1] || save.done[idx];
export const isWorldUnlocked = (w: number) => isUnlocked(w * 10);
export const completedCount = () => save.done.filter(Boolean).length;
export const starCount = () => save.stars.reduce((a, b) => a + b, 0);

/** "Play" continues from the first level not completed yet (the last level when all are done). */
export function nextLevel(): number {
  const i = save.done.findIndex((d) => !d);
  return i < 0 ? TOTAL_LEVELS - 1 : i;
}

export function resetAll() {
  const b = blank();
  save.stars = b.stars; save.best = b.best; save.done = b.done;
  persist();
}
