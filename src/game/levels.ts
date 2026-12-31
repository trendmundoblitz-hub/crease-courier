import type { LevelDef } from "./types.ts";

function L(
  id: number,
  rows: number,
  cols: number,
  maxFolds: number,
  tiles: string[],
  teach?: LevelDef["teach"],
): LevelDef {
  return { id, rows, cols, maxFolds, tiles, teach, tutorial: Boolean(teach), par: maxFolds };
}

export const LEVELS: LevelDef[] = [
  L(1, 1, 3, 1, ["C1:EW  O  D1:EW"], "fold"),
  L(2, 1, 3, 1, ["C1:E  O  D1:E"], "mirror"),
  L(3, 1, 4, 2, ["C1:E  O  O  D1:W"]),
  L(4, 3, 1, 1, ["C1:NS", "O", "D1:NS"]),
  L(5, 2, 3, 1, ["C1:E  NS+O  D1:W", "O  EW  O"], "window"),
  L(6, 3, 3, 2, ["C1:E  NS+O  D1:W", "O  EW  O", "O  O  O"]),
  L(7, 2, 3, 1, ["C1:E  O  D1:E", "C2:E  O  D2:E"], "pair"),
  L(8, 2, 4, 2, ["C1:E  O  O  D1:W", "C2:E  EW  O  D2:W"]),
  L(9, 3, 3, 2, ["C1:E  EW  O", "O  NS+O  D1:S", "O  O  O"]),
  L(10, 1, 3, 1, ["C1:W  O  D1:W"]),
  L(11, 2, 3, 1, ["C1:E  EW  D1:E", "O  .  O"], "blank"),
  L(12, 3, 3, 2, ["C1:E  .  D1:W", "O  NS+O  O", "O  EW  O"]),
  L(13, 2, 4, 2, ["C1:E  O  .  D1:E", "O  EW  O  O"]),
  L(14, 3, 3, 2, ["C1:E  O  D1:W", "O  .  O", "O  EW  O"]),
  L(15, 3, 3, 2, ["C1:E  O  D1:S", "O  NS+O  O", "O  EW  O"]),
  L(16, 3, 4, 3, ["C1:E  O  O  D1:E", "O  NS+O  EW  O", "O  O  D2:N  C2:S"]),
  L(17, 2, 4, 2, ["C1:E  O  O  D1:W", "O  EW  NS  O"]),
  L(18, 4, 3, 3, ["C1:S  O  O", "NS  O  O", "O  EW+O  D1:W", "O  O  O"]),
  L(19, 3, 3, 2, ["C1:S  O  C2:S", "O  NS  O", "D1:N  O  D2:N"]),
  L(20, 3, 3, 1, ["O  EW  O", "C1:E  O  D1:W", "O  O  O"]),
  L(21, 3, 3, 2, ["C1:E  EW  D1:E", "O  .  O", "O  O  O"], "order"),
  L(22, 3, 3, 2, ["O  .  O", "C1:E  EW  D1:E", "O  NS  O"]),
  L(23, 4, 4, 3, ["C1:E  O  O  D1:S", "O  NS+O  EW  O", "C2:N  O  .  D2:N", "O  EW  O  O"]),
  L(24, 2, 4, 2, ["C1:E  O  O  D1:W", "C2:E  O  O  D2:W"]),
  L(25, 3, 4, 3, ["C1:E  .  O  D1:E", "O  NS+O  EW  O", "O  O  O  O"]),
  L(26, 4, 3, 3, ["C1:S  O  C2:S", "NS  O  NS", "O  EW+O  O", "D1:N  O  D2:N"]),
  L(27, 2, 3, 1, ["C1:E  O  D1:W", "NS  EW+O  O"]),
  L(28, 3, 4, 3, ["C1:E  O  O  D1:W", "O  NS+O  .  O", "C2:S  EW  O  D2:N"]),
  L(29, 2, 4, 2, ["C1:E  O  NS+O  D1:W", "O  EW  O  O"]),
  L(30, 4, 3, 3, ["C1:E  O  D1:W", "O  NS+O  O", "O  EW  O", "C2:N  O  D2:N"]),
  L(31, 3, 4, 2, ["C1:E  O  .  D1:W", "O  EW  O  O", "O  O  O  O"]),
  L(32, 4, 4, 4, ["C1:E  O  NS+O  D1:W", "O  EW  O  O", "C2:S  O  .  D2:N", "O  O  EW  O"]),
  L(33, 2, 3, 1, ["C1:E  O  D1:W", "O  EW  O"]),
  L(34, 3, 3, 3, ["C1:E  .  O", "O  NS+O  D1:S", "O  EW  O"]),
  L(35, 4, 4, 3, ["C1:S  O  O  D1:S", "NS  EW+O  O  NS", "O  .  O  O", "D2:N  O  O  C2:N"]),
  L(36, 3, 3, 2, ["C1:S  O  O", "NS  EW+O  D1:W", "O  O  O"]),
  L(37, 3, 4, 3, ["C1:E  O  .  D1:E", "O  EW+O  NS  O", "O  O  D2:W  C2:E"]),
  L(38, 4, 5, 4, ["C1:E  O  O  O  D1:E", "O  NS+O  EW  O  O", "C2:N  O  .  O  D2:N", "O  EW  O  O  O"]),
  L(39, 3, 3, 2, ["O  O  D1:W", "C1:E  NS+O  EW", "O  O  O"]),
  L(40, 4, 5, 4, ["C1:E  O  O  NS+O  D1:S", "O  EW  O  O  O", "C2:E  .  O  O  D2:W", "O  O  NS  EW  O"]),
];

export const LEVEL_COUNT = LEVELS.length;
