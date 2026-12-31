import { todayKey } from "./rng.ts";

export interface TownPlacement {
  id: string;
  slot: number;
}

export interface SaveData {
  version: 2;
  unlocked: number;
  completed: number[];
  coins: number;
  muted: boolean;
  tutorialDone: boolean;
  consent: "unknown" | "granted" | "denied";
  removeAds: boolean;
  deluxe: boolean;
  hintsDate: string;
  hintsUsedToday: number;
  dailyDate: string;
  dailyDone: boolean;
  dailyFolds: number;
  streak: number;
  lastDaily: string;
  graceWeek: string;
  endlessBest: number;
  townOwned: string[];
  townPlaced: TownPlacement[];
  firstPlayDate: string;
  winsSinceInterstitial: number;
  lastInterstitialAt: number;
  skipNextInterstitial: boolean;
  seenHub: boolean;
}

const KEY = "crease-courier-v2";

export function defaultSave(): SaveData {
  const today = todayKey();
  return {
    version: 2,
    unlocked: 1,
    completed: [],
    coins: 0,
    muted: false,
    tutorialDone: false,
    consent: "unknown",
    removeAds: false,
    deluxe: false,
    hintsDate: today,
    hintsUsedToday: 0,
    dailyDate: "",
    dailyDone: false,
    dailyFolds: 0,
    streak: 0,
    lastDaily: "",
    graceWeek: "",
    endlessBest: 0,
    townOwned: [],
    townPlaced: [],
    firstPlayDate: today,
    winsSinceInterstitial: 0,
    lastInterstitialAt: 0,
    skipNextInterstitial: false,
    seenHub: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return { ...defaultSave(), ...parsed, version: 2 };
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function refreshDailyHints(data: SaveData): SaveData {
  const today = todayKey();
  if (data.hintsDate === today) return data;
  return { ...data, hintsDate: today, hintsUsedToday: 0 };
}

export function freeHintAllowance(data: SaveData): number {
  return data.deluxe ? 5 : 2;
}

export function markComplete(data: SaveData, levelId: number, totalLevels: number): SaveData {
  const completed = data.completed.includes(levelId)
    ? data.completed
    : [...data.completed, levelId].sort((a, b) => a - b);
  const unlocked = Math.min(totalLevels, Math.max(data.unlocked, levelId + 1));
  return { ...data, completed, unlocked };
}
