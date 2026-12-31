import { boardFromLevel, checkSolution } from "../src/game/engine.ts";
import { LEVELS } from "../src/game/levels.ts";
import { solveLevel } from "../src/game/solver.ts";

let failed = 0;
for (const level of LEVELS) {
  const startSolved = checkSolution(boardFromLevel(level)).solved;
  const result = solveLevel(level);
  const status = result.solvable && !startSolved ? "OK" : "FAIL";
  if (status === "FAIL") failed += 1;
  const folds = result.folds.join(" ") || "-";
  console.log(
    `L${String(level.id).padStart(2, "0")} ${status}  folds=${result.folds.length}/${level.maxFolds}  [${folds}]  explored=${result.statesExplored}${startSolved ? "  START_SOLVED" : ""}`,
  );
}

if (failed) {
  console.error(`\n${failed} level(s) failed`);
  process.exit(1);
}
console.log(`\nAll ${LEVELS.length} levels solvable.`);
