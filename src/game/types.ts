export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

export type Edge = "N" | "E" | "S" | "W";

export const EDGES: readonly Edge[] = ["N", "E", "S", "W"];

export interface Layer {
  roads: number;
  window: boolean;
  courier?: number;
  dest?: number;
}

export interface Cell {
  layers: Layer[];
}

export interface Board {
  rows: number;
  cols: number;
  cells: Cell[][];
}

export interface CourierPath {
  id: number;
  cells: Array<{ r: number; c: number }>;
  reached: boolean;
}

export interface SolveCheck {
  solved: boolean;
  paths: CourierPath[];
}

export type Teach = "fold" | "mirror" | "window" | "pair" | "blank" | "order";

export interface LevelDef {
  id: number;
  rows: number;
  cols: number;
  maxFolds: number;
  tiles: string[];
  tutorial?: boolean;
  teach?: Teach;
  par?: number;
}
