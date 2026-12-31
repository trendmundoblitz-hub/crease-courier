import { applyFolds, boardFromLevel, boardHash, canFold, checkSolution, cloneBoard, foldBoard } from "./engine.ts";
import { EDGES, type Board, type Edge, type LevelDef } from "./types.ts";

export interface SearchResult {
  solvable: boolean;
  folds: Edge[];
  statesExplored: number;
}

export function solveBoard(board: Board, maxFolds: number): SearchResult {
  const start = cloneBoard(board);
  if (checkSolution(start).solved) {
    return { solvable: true, folds: [], statesExplored: 1 };
  }
  const queue: Array<{ board: Board; folds: Edge[] }> = [{ board: start, folds: [] }];
  const seen = new Set<string>([boardHash(start)]);
  let explored = 1;
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.folds.length >= maxFolds) continue;
    for (const edge of EDGES) {
      if (!canFold(cur.board, edge)) continue;
      const next = foldBoard(cur.board, edge);
      const hash = boardHash(next);
      if (seen.has(hash)) continue;
      seen.add(hash);
      explored += 1;
      const folds = [...cur.folds, edge];
      if (checkSolution(next).solved) {
        return { solvable: true, folds, statesExplored: explored };
      }
      queue.push({ board: next, folds });
    }
  }
  return { solvable: false, folds: [], statesExplored: explored };
}

export function solveLevel(level: LevelDef): SearchResult {
  return solveBoard(boardFromLevel(level), level.maxFolds);
}

export function hintFolds(board: Board, foldsLeft: number): Edge[] | null {
  const result = solveBoard(board, foldsLeft);
  return result.solvable ? result.folds : null;
}

export function verifyIntended(level: LevelDef, folds: Edge[]): boolean {
  if (folds.length > level.maxFolds) return false;
  return checkSolution(applyFolds(boardFromLevel(level), folds)).solved;
}
