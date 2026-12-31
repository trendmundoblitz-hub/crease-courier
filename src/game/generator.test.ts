import { describe, expect, it } from "vitest";
import { boardFromLevel, checkSolution } from "./engine.ts";
import { generateDaily, generateEndless, generatePuzzle } from "./generator.ts";
import { solveLevel } from "./solver.ts";

describe("generator", () => {
  it("only returns solvable puzzles", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const puzzle = generatePuzzle(seed * 17, 1 + (seed % 5));
      expect(checkSolution(boardFromLevel(puzzle.level)).solved).toBe(false);
      expect(solveLevel(puzzle.level).solvable).toBe(true);
    }
  });

  it("makes the same daily puzzle for a date", () => {
    const a = generateDaily("2026-12-31");
    const b = generateDaily("2026-12-31");
    expect(a.level.tiles).toEqual(b.level.tiles);
    expect(solveLevel(a.level).solvable).toBe(true);
  });

  it("ramps endless waves with solvable boards", () => {
    const wave = generateEndless(7, 4);
    expect(solveLevel(wave.level).solvable).toBe(true);
  });
});
