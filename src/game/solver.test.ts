import { describe, expect, it } from "vitest";
import { boardFromLevel, boardHash, checkSolution, foldBoard } from "./engine.ts";
import { LEVELS } from "./levels.ts";
import { solveLevel, verifyIntended } from "./solver.ts";

describe("levels", () => {
  it("has 40 campaign levels", () => {
    expect(LEVELS).toHaveLength(40);
  });

  it("parses every level", () => {
    for (const level of LEVELS) {
      const board = boardFromLevel(level);
      expect(board.rows).toBe(level.rows);
      expect(board.cols).toBe(level.cols);
    }
  });

  it("is not already solved at the start", () => {
    for (const level of LEVELS) {
      expect(checkSolution(boardFromLevel(level)).solved, `level ${level.id}`).toBe(false);
    }
  });

  it("uses a unique starting board for every level", () => {
    const seen = new Map<string, number>();
    for (const level of LEVELS) {
      const hash = boardHash(boardFromLevel(level));
      expect(seen.has(hash), `level ${level.id} repeats level ${seen.get(hash)}`).toBe(false);
      seen.set(hash, level.id);
    }
  });

  it("introduces each new idea on a short teaching level", () => {
    expect(LEVELS.filter((level) => level.teach).map((level) => [level.id, level.teach])).toEqual([
      [1, "fold"],
      [2, "mirror"],
      [5, "window"],
      [7, "pair"],
      [11, "blank"],
      [21, "order"],
    ]);
  });

  it("is solvable within the fold budget", () => {
    const failures: string[] = [];
    for (const level of LEVELS) {
      const result = solveLevel(level);
      if (!result.solvable) failures.push(`level ${level.id}`);
      else {
        expect(result.folds.length).toBeLessThanOrEqual(level.maxFolds);
        expect(verifyIntended(level, result.folds)).toBe(true);
      }
    }
    expect(failures).toEqual([]);
  });
});

describe("folding", () => {
  it("mirrors east-west roads on a horizontal fold", () => {
    const board = boardFromLevel(LEVELS[1]);
    const folded = foldBoard(board, "E");
    expect(folded.cols).toBe(2);
    expect(checkSolution(folded).solved).toBe(true);
  });
});
