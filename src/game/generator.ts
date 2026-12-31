import { boardFromLevel, checkSolution } from "./engine.ts";
import { mulberry32, pick } from "./rng.ts";
import { solveLevel } from "./solver.ts";
import type { LevelDef } from "./types.ts";

const ROADS = ["EW", "NS", "E", "W", "N", "S", "NE", "NW", "SE", "SW", "NES", "NEW", "NSE", "ESW", "NESW"];

export interface GeneratedPuzzle {
  level: LevelDef;
  solution: string[];
  seed: number;
}

function tile(rng: () => number, difficulty: number): string {
  const roll = rng();
  if (roll < 0.18 + difficulty * 0.02) return "O";
  if (roll < 0.28) return ".";
  const road = pick(rng, ROADS);
  if (rng() < 0.22 + difficulty * 0.04) return `${road}+O`;
  return road;
}

function buildCandidate(rng: () => number, difficulty: number, id: number): LevelDef {
  const size = difficulty <= 1 ? 3 : difficulty === 2 ? 3 : difficulty === 3 ? 4 : 4;
  const rows = size;
  const cols = difficulty >= 4 && rng() > 0.5 ? 5 : size;
  const maxFolds = Math.min(4, 1 + Math.floor(difficulty / 1.4) + (rng() > 0.6 ? 1 : 0));
  const couriers = difficulty >= 3 && rng() > 0.45 ? 2 : 1;
  const grid: string[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => tile(rng, difficulty)),
  );

  grid[0][0] = `C1:${pick(rng, ["E", "EW", "ES", "S"])}`;
  grid[0][cols - 1] = `D1:${pick(rng, ["W", "EW", "SW", "S"])}`;
  if (couriers === 2) {
    grid[rows - 1][0] = `C2:${pick(rng, ["E", "N", "NE", "EW"])}`;
    grid[rows - 1][cols - 1] = `D2:${pick(rng, ["W", "N", "NW", "EW"])}`;
  }
  if (difficulty >= 2) {
    const wr = 1 + Math.floor(rng() * Math.max(1, rows - 2));
    const wc = 1 + Math.floor(rng() * Math.max(1, cols - 2));
    if (!grid[wr][wc].startsWith("C") && !grid[wr][wc].startsWith("D")) {
      grid[wr][wc] = `${pick(rng, ["NS", "EW", "NESW"])}+O`;
    }
  }

  return {
    id,
    rows,
    cols,
    maxFolds,
    tiles: grid.map((row) => row.join("  ")),
    par: maxFolds,
  };
}

export function generatePuzzle(seed: number, difficulty: number, id = 0): GeneratedPuzzle {
  const rng = mulberry32(seed || 1);
  for (let attempt = 0; attempt < 120; attempt++) {
    const level = buildCandidate(rng, difficulty, id);
    try {
      const board = boardFromLevel(level);
      if (checkSolution(board).solved) continue;
      const solved = solveLevel(level);
      if (!solved.solvable || solved.folds.length === 0) continue;
      if (solved.folds.length > level.maxFolds) continue;
      return { level: { ...level, par: solved.folds.length, maxFolds: Math.max(level.maxFolds, solved.folds.length) }, solution: solved.folds, seed };
    } catch {
      continue;
    }
  }
  // Guaranteed fallback: a known solvable fold puzzle, still deterministic.
  const fallback: LevelDef = {
    id,
    rows: 1,
    cols: 3,
    maxFolds: 1,
    par: 1,
    tiles: ["C1:E  O  D1:E"],
  };
  return { level: fallback, solution: ["E"], seed };
}

export function generateDaily(dateKey: string): GeneratedPuzzle {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) seed = (seed * 33 + dateKey.charCodeAt(i)) >>> 0;
  return generatePuzzle(seed ^ 0xc0ffee, 3, 0);
}

export function generateEndless(seed: number, wave: number): GeneratedPuzzle {
  const difficulty = Math.min(5, 1 + Math.floor(wave / 2));
  return generatePuzzle((seed + wave * 9973) >>> 0, difficulty, wave);
}
