import { weekKey } from "./rng.ts";
import type { SaveData } from "./storage.ts";

function dayDiff(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

export function applyDailyStreak(save: SaveData, today: string): SaveData {
  if (save.lastDaily === today) return save;
  if (!save.lastDaily) return { ...save, streak: 1, lastDaily: today };
  const gap = dayDiff(save.lastDaily, today);
  if (gap === 1) return { ...save, streak: save.streak + 1, lastDaily: today };
  const week = weekKey(new Date(`${today}T00:00:00Z`));
  if (gap === 2 && save.graceWeek !== week) {
    return { ...save, streak: save.streak + 1, lastDaily: today, graceWeek: week };
  }
  return { ...save, streak: 1, lastDaily: today };
}

export function emojiCard(date: string, folds: number, par: number, streak: number): string {
  const marks = Array.from({ length: Math.max(par, folds) }, (_, i) => (i < folds ? "🟧" : "⬜")).join("");
  return `Crease Courier ${date}\n${marks}\n🦊 delivered in ${folds}\n🔥 ${streak}`;
}
