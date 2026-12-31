import {
  E,
  N,
  S,
  W,
  type Board,
  type Cell,
  type CourierPath,
  type Edge,
  type Layer,
  type LevelDef,
  type SolveCheck,
} from "./types.ts";

const ROAD_CHARS: Record<string, number> = {
  N,
  E,
  S,
  W,
};

export function cloneLayer(layer: Layer): Layer {
  return {
    roads: layer.roads,
    window: layer.window,
    courier: layer.courier,
    dest: layer.dest,
  };
}

export function cloneBoard(board: Board): Board {
  return {
    rows: board.rows,
    cols: board.cols,
    cells: board.cells.map((row) =>
      row.map((cell) => ({ layers: cell.layers.map(cloneLayer) })),
    ),
  };
}

export function parseRoads(token: string): number {
  let roads = 0;
  for (const ch of token) {
    const bit = ROAD_CHARS[ch];
    if (bit) roads |= bit;
  }
  return roads;
}

export function parseTile(spec: string): Layer {
  const layer: Layer = { roads: 0, window: false };
  const parts = spec.split("+").map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part === "." || part === "") continue;
    if (part === "O") {
      layer.window = true;
      continue;
    }
    const courier = /^C(\d+)(?::([NESW]*))?$/.exec(part);
    if (courier) {
      layer.courier = Number(courier[1]);
      if (courier[2]) layer.roads |= parseRoads(courier[2]);
      continue;
    }
    const dest = /^D(\d+)(?::([NESW]*))?$/.exec(part);
    if (dest) {
      layer.dest = Number(dest[1]);
      if (dest[2]) layer.roads |= parseRoads(dest[2]);
      continue;
    }
    if (/^[NESW]+$/.test(part)) {
      layer.roads |= parseRoads(part);
      continue;
    }
    throw new Error(`Bad tile spec: ${spec}`);
  }
  return layer;
}

export function boardFromLevel(level: LevelDef): Board {
  if (level.tiles.length !== level.rows) {
    throw new Error(`Level ${level.id} row count mismatch`);
  }
  const cells: Cell[][] = level.tiles.map((row, r) => {
    const specs = row.trim().split(/\s+/);
    if (specs.length !== level.cols) {
      throw new Error(`Level ${level.id} col count mismatch at row ${r}`);
    }
    return specs.map((spec) => ({ layers: [parseTile(spec)] }));
  });
  return { rows: level.rows, cols: level.cols, cells };
}

export function mirrorRoads(roads: number, edge: Edge): number {
  if (edge === "E" || edge === "W") {
    let next = roads & (N | S);
    if (roads & E) next |= W;
    if (roads & W) next |= E;
    return next;
  }
  let next = roads & (E | W);
  if (roads & N) next |= S;
  if (roads & S) next |= N;
  return next;
}

export function mirrorLayer(layer: Layer, edge: Edge): Layer {
  return { ...cloneLayer(layer), roads: mirrorRoads(layer.roads, edge) };
}

export function canFold(board: Board, edge: Edge): boolean {
  if (edge === "N" || edge === "S") return board.rows >= 2;
  return board.cols >= 2;
}

function stackOnto(target: Cell, moving: Cell, edge: Edge): void {
  const flipped = [...moving.layers].reverse().map((layer) => mirrorLayer(layer, edge));
  target.layers.push(...flipped);
}

export function foldBoard(board: Board, edge: Edge): Board {
  if (!canFold(board, edge)) {
    throw new Error(`Cannot fold ${edge} on ${board.rows}x${board.cols}`);
  }
  const next = cloneBoard(board);
  if (edge === "W") {
    for (let r = 0; r < next.rows; r++) {
      stackOnto(next.cells[r][1], next.cells[r][0], edge);
    }
    for (let r = 0; r < next.rows; r++) next.cells[r].shift();
    next.cols -= 1;
  } else if (edge === "E") {
    const last = next.cols - 1;
    for (let r = 0; r < next.rows; r++) {
      stackOnto(next.cells[r][last - 1], next.cells[r][last], edge);
    }
    for (let r = 0; r < next.rows; r++) next.cells[r].pop();
    next.cols -= 1;
  } else if (edge === "N") {
    for (let c = 0; c < next.cols; c++) {
      stackOnto(next.cells[1][c], next.cells[0][c], edge);
    }
    next.cells.shift();
    next.rows -= 1;
  } else {
    const last = next.rows - 1;
    for (let c = 0; c < next.cols; c++) {
      stackOnto(next.cells[last - 1][c], next.cells[last][c], edge);
    }
    next.cells.pop();
    next.rows -= 1;
  }
  return next;
}

export function visibleLayers(cell: Cell): Layer[] {
  const seen: Layer[] = [];
  for (let i = cell.layers.length - 1; i >= 0; i--) {
    const layer = cell.layers[i];
    seen.push(layer);
    if (!layer.window) break;
  }
  return seen;
}

export function visibleRoads(cell: Cell): number {
  let roads = 0;
  for (const layer of visibleLayers(cell)) roads |= layer.roads;
  return roads;
}

export function cellThickness(cell: Cell): number {
  return cell.layers.length;
}

export function findMarker(
  board: Board,
  kind: "courier" | "dest",
  id: number,
): { r: number; c: number } | null {
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      for (const layer of board.cells[r][c].layers) {
        if (kind === "courier" ? layer.courier === id : layer.dest === id) {
          return { r, c };
        }
      }
    }
  }
  return null;
}

export function courierIds(board: Board): number[] {
  const ids = new Set<number>();
  for (const row of board.cells) {
    for (const cell of row) {
      for (const layer of cell.layers) {
        if (layer.courier) ids.add(layer.courier);
      }
    }
  }
  return [...ids].sort((a, b) => a - b);
}

const DELTA: Record<Edge, { r: number; c: number; bit: number; opp: number }> = {
  N: { r: -1, c: 0, bit: N, opp: S },
  E: { r: 0, c: 1, bit: E, opp: W },
  S: { r: 1, c: 0, bit: S, opp: N },
  W: { r: 0, c: -1, bit: W, opp: E },
};

export function neighbors(
  board: Board,
  r: number,
  c: number,
): Array<{ r: number; c: number }> {
  const roads = visibleRoads(board.cells[r][c]);
  const out: Array<{ r: number; c: number }> = [];
  for (const edge of ["N", "E", "S", "W"] as const) {
    const d = DELTA[edge];
    if ((roads & d.bit) === 0) continue;
    const nr = r + d.r;
    const nc = c + d.c;
    if (nr < 0 || nc < 0 || nr >= board.rows || nc >= board.cols) continue;
    if ((visibleRoads(board.cells[nr][nc]) & d.opp) === 0) continue;
    out.push({ r: nr, c: nc });
  }
  return out;
}

export function findPath(
  board: Board,
  start: { r: number; c: number },
  goal: { r: number; c: number },
): Array<{ r: number; c: number }> | null {
  if (start.r === goal.r && start.c === goal.c) return [start];
  const key = (r: number, c: number) => `${r},${c}`;
  const prev = new Map<string, string | null>();
  const queue: Array<{ r: number; c: number }> = [start];
  prev.set(key(start.r, start.c), null);
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nxt of neighbors(board, cur.r, cur.c)) {
      const k = key(nxt.r, nxt.c);
      if (prev.has(k)) continue;
      prev.set(k, key(cur.r, cur.c));
      if (nxt.r === goal.r && nxt.c === goal.c) {
        const path: Array<{ r: number; c: number }> = [nxt];
        let walk: string | null = key(cur.r, cur.c);
        while (walk) {
          const [rs, cs] = walk.split(",");
          path.push({ r: Number(rs), c: Number(cs) });
          walk = prev.get(walk) ?? null;
        }
        path.reverse();
        return path;
      }
      queue.push(nxt);
    }
  }
  return null;
}

export function checkSolution(board: Board): SolveCheck {
  const paths: CourierPath[] = [];
  let solved = true;
  for (const id of courierIds(board)) {
    const start = findMarker(board, "courier", id);
    const dest = findMarker(board, "dest", id);
    if (!start || !dest) {
      solved = false;
      paths.push({ id, cells: start ? [start] : [], reached: false });
      continue;
    }
    const path = findPath(board, start, dest);
    if (!path) {
      solved = false;
      paths.push({ id, cells: [start], reached: false });
    } else {
      paths.push({ id, cells: path, reached: true });
    }
  }
  if (paths.length === 0) solved = false;
  return { solved, paths };
}

export function boardHash(board: Board): string {
  const parts: string[] = [`${board.rows}x${board.cols}`];
  for (const row of board.cells) {
    for (const cell of row) {
      parts.push(
        cell.layers
          .map((layer) => {
            const mark = `${layer.courier ? `C${layer.courier}` : ""}${layer.dest ? `D${layer.dest}` : ""}`;
            return `${layer.roads}${layer.window ? "O" : ""}${mark}`;
          })
          .join("/"),
      );
    }
    parts.push("|");
  }
  return parts.join(",");
}

export function applyFolds(board: Board, folds: Edge[]): Board {
  let next = board;
  for (const edge of folds) next = foldBoard(next, edge);
  return next;
}
