import { visibleLayers, visibleRoads } from "../game/engine.ts";
import { E, N, S, W, type Board, type Cell, type Edge } from "../game/types.ts";

export const COURIER_COLORS = ["#e36b4a", "#2f7d78", "#c4922a", "#7a5ea7"];

export interface Layout {
  tile: number;
  originX: number;
  originY: number;
  boardW: number;
  boardH: number;
  pad: number;
}

export interface FoldAnim {
  edge: Edge;
  t: number;
  board: Board;
}

export interface RunAnim {
  t: number;
  paths: Array<Array<{ r: number; c: number }>>;
  ids: number[];
  reached: boolean[];
}

export interface SceneOpts {
  fold?: FoldAnim | null;
  run?: RunAnim | null;
  pulse?: Edge | null;
  time: number;
  hintEdge?: Edge | null;
  highlightWindows?: boolean;
  hideCouriers?: boolean;
}

function paperNoise(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function layoutBoard(width: number, height: number, board: Board): Layout {
  const pad = Math.max(36, Math.min(width, height) * 0.08);
  const tile = Math.floor(
    Math.min((width - pad * 2) / board.cols, (height - pad * 2) / board.rows, 128),
  );
  const boardW = tile * board.cols;
  const boardH = tile * board.rows;
  return {
    tile,
    originX: Math.round((width - boardW) / 2),
    originY: Math.round((height - boardH) / 2),
    boardW,
    boardH,
    pad,
  };
}

export function hitEdge(layout: Layout, board: Board, x: number, y: number): Edge | null {
  const { originX, originY, boardW, boardH, pad } = layout;
  const slop = Math.max(28, pad);
  if (x >= originX - slop && x <= originX + boardW + slop && y >= originY - slop && y <= originY + boardH + slop) {
    const left = Math.abs(x - originX);
    const right = Math.abs(x - (originX + boardW));
    const top = Math.abs(y - originY);
    const bottom = Math.abs(y - (originY + boardH));
    const nearLeft = x <= originX + layout.tile * 0.28 && left <= slop + layout.tile * 0.28;
    const nearRight = x >= originX + boardW - layout.tile * 0.28 && right <= slop + layout.tile * 0.28;
    const nearTop = y <= originY + layout.tile * 0.28 && top <= slop + layout.tile * 0.28;
    const nearBottom = y >= originY + boardH - layout.tile * 0.28 && bottom <= slop + layout.tile * 0.28;
    const candidates: Array<{ edge: Edge; dist: number; ok: boolean }> = [
      { edge: "W", dist: left, ok: nearLeft && board.cols >= 2 },
      { edge: "E", dist: right, ok: nearRight && board.cols >= 2 },
      { edge: "N", dist: top, ok: nearTop && board.rows >= 2 },
      { edge: "S", dist: bottom, ok: nearBottom && board.rows >= 2 },
    ];
    const hits = candidates.filter((c) => c.ok).sort((a, b) => a.dist - b.dist);
    if (hits[0] && (hits[0].dist <= slop || hits[0].ok)) return hits[0].edge;
  }
  return null;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawPaperSheet(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.shadowColor = "rgba(40, 24, 12, 0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = "#f4e6c8";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.clip();
  ctx.fillStyle = "#f7edd6";
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 90; i++) {
    const px = x + paperNoise(i, 2.2) * w;
    const py = y + paperNoise(i, 7.7) * h;
    ctx.fillStyle = `rgba(120, 90, 50, ${0.025 + paperNoise(i, 1.1) * 0.03})`;
    ctx.fillRect(px, py, 1.4, 1.4);
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(90, 64, 36, 0.28)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 10);
  ctx.stroke();
}

function drawRoads(ctx: CanvasRenderingContext2D, roads: number, cx: number, cy: number, tile: number): void {
  if (!roads) return;
  ctx.save();
  ctx.strokeStyle = "#2c3544";
  ctx.lineWidth = Math.max(5, tile * 0.13);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (roads & N) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - tile / 2);
  }
  if (roads & S) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + tile / 2);
  }
  if (roads & E) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + tile / 2, cy);
  }
  if (roads & W) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - tile / 2, cy);
  }
  ctx.stroke();
  ctx.fillStyle = "#2c3544";
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3.2, tile * 0.07), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWindowHole(ctx: CanvasRenderingContext2D, x: number, y: number, tile: number): void {
  const inset = tile * 0.16;
  ctx.save();
  roundRect(ctx, x + inset, y + inset, tile - inset * 2, tile - inset * 2, tile * 0.12);
  ctx.fillStyle = "rgba(70, 48, 28, 0.18)";
  ctx.fill();
  ctx.strokeStyle = "rgba(80, 56, 32, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  id: number,
  x: number,
  y: number,
  scale: number,
  hop = 0,
  time = 0,
): void {
  const kind = (id - 1) % 3;
  const blink = Math.sin(time / 420 + id) > 0.92;
  ctx.save();
  ctx.translate(x, y - hop);
  ctx.scale(scale, scale);
  if (kind === 0) {
    const wag = Math.sin(time / 180) * 0.35;
    ctx.fillStyle = "#e36b4a";
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.quadraticCurveTo(16, 2 + wag * 8, 14, -6);
    ctx.quadraticCurveTo(10, 2, 5, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(-11, -12);
    ctx.lineTo(-3, -6);
    ctx.moveTo(7, -2);
    ctx.lineTo(11, -12);
    ctx.lineTo(3, -6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f7edd6";
    ctx.beginPath();
    ctx.ellipse(0, 3, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2c3544";
    ctx.beginPath();
    ctx.arc(0, 2.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 1) {
    const twitch = Math.sin(time / 260) * 1.4;
    ctx.fillStyle = "#efe2cc";
    ctx.beginPath();
    ctx.ellipse(-4, -12, 2.4, 7, -0.25 + twitch * 0.04, 0, Math.PI * 2);
    ctx.ellipse(4 + twitch * 0.3, -12, 2.4, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3c2cc";
    ctx.beginPath();
    ctx.ellipse(-4, -12, 1.1, 4.2, -0.25, 0, Math.PI * 2);
    ctx.ellipse(4, -12, 1.1, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#efe2cc";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e7a0b0";
    ctx.beginPath();
    ctx.arc(-3, 1, 1.3, 0, Math.PI * 2);
    ctx.arc(3, 1, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#7a5ea7";
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(-5, -10);
    ctx.lineTo(-1, -3);
    ctx.moveTo(8, -2);
    ctx.lineTo(5, -10);
    ctx.lineTo(1, -3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 1, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4e6c8";
    ctx.beginPath();
    ctx.arc(-3.2, 0, 2.6, 0, Math.PI * 2);
    ctx.arc(3.2, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2c3544";
    if (!blink) {
      ctx.beginPath();
      ctx.arc(-3.2, 0, 1.2, 0, Math.PI * 2);
      ctx.arc(3.2, 0, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#e0b14a";
    ctx.beginPath();
    ctx.moveTo(-1.4, 2.2);
    ctx.lineTo(0, 4.4);
    ctx.lineTo(1.4, 2.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#2c3544";
  if (kind !== 2) {
    if (blink) {
      ctx.strokeStyle = "#2c3544";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.6, -1);
      ctx.lineTo(-1.6, -1);
      ctx.moveTo(1.6, -1);
      ctx.lineTo(3.6, -1);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-2.6, -1, 1.1, 0, Math.PI * 2);
      ctx.arc(2.6, -1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMarkers(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  x: number,
  y: number,
  tile: number,
  time: number,
  hideCouriers: boolean,
): void {
  const couriers: number[] = [];
  const dests: number[] = [];
  for (const layer of cell.layers) {
    if (layer.courier) couriers.push(layer.courier);
    if (layer.dest) dests.push(layer.dest);
  }
  dests.forEach((id, i) => {
    const color = COURIER_COLORS[(id - 1) % COURIER_COLORS.length];
    const hx = x + tile * 0.72;
    const hy = y + tile * 0.3 + i * 8;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(hx - 9, hy + 2);
    ctx.lineTo(hx, hy - 9);
    ctx.lineTo(hx + 9, hy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f7edd6";
    ctx.fillRect(hx - 7, hy + 2, 14, 10);
    ctx.fillStyle = color;
    ctx.fillRect(hx - 2.5, hy + 5, 5, 7);
  });
  if (hideCouriers) return;
  couriers.forEach((id, i) => {
    const ax = x + tile * 0.28;
    const ay = y + tile * 0.7 - i * 12;
    const bob = Math.sin(time / 280 + id) * 1.6;
    ctx.fillStyle = "rgba(247, 237, 214, 0.92)";
    ctx.beginPath();
    ctx.arc(ax, ay, Math.max(11, tile * 0.16), 0, Math.PI * 2);
    ctx.fill();
    drawAnimal(ctx, id, ax, ay, Math.max(0.9, tile / 74), bob, time);
  });
}

export function drawCell(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  x: number,
  y: number,
  tile: number,
  showGrid: boolean,
  time = 0,
  hideCouriers = false,
): void {
  const layers = cell.layers;
  const top = layers[layers.length - 1];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, tile, tile);
  ctx.clip();

  if (!top.window) {
    ctx.fillStyle = "#f3e4c4";
    ctx.fillRect(x, y, tile, tile);
  }

  const visible = visibleLayers(cell);
  for (let i = visible.length - 1; i >= 0; i--) {
    const layer = visible[i];
    if (!layer.window) {
      ctx.fillStyle = i === 0 ? "#f6ead0" : "#efe0c0";
      ctx.fillRect(x, y, tile, tile);
    } else {
      drawWindowHole(ctx, x, y, tile);
    }
    drawRoads(ctx, layer.roads, x + tile / 2, y + tile / 2, tile);
  }

  if (cell.layers.length > 1) {
    ctx.fillStyle = "rgba(80, 50, 20, 0.08)";
    ctx.fillRect(x, y + tile - 4, tile, 4);
  }

  if (showGrid) {
    ctx.strokeStyle = "rgba(90, 64, 36, 0.18)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
  }
  ctx.restore();
  drawMarkers(ctx, cell, x, y, tile, time, hideCouriers);
}

function drawTabs(ctx: CanvasRenderingContext2D, layout: Layout, board: Board, pulse: Edge | null, time: number): void {
  const { originX, originY, boardW, boardH, tile } = layout;
  const glow = 0.45 + Math.sin(time / 220) * 0.25;
  const tabs: Array<{ edge: Edge; x: number; y: number; w: number; h: number }> = [];
  if (board.cols >= 2) {
    tabs.push({ edge: "W", x: originX - 16, y: originY + boardH / 2 - 18, w: 12, h: 36 });
    tabs.push({ edge: "E", x: originX + boardW + 4, y: originY + boardH / 2 - 18, w: 12, h: 36 });
  }
  if (board.rows >= 2) {
    tabs.push({ edge: "N", x: originX + boardW / 2 - 18, y: originY - 16, w: 36, h: 12 });
    tabs.push({ edge: "S", x: originX + boardW / 2 - 18, y: originY + boardH + 4, w: 36, h: 12 });
  }
  for (const tab of tabs) {
    ctx.save();
    if (pulse === tab.edge) {
      ctx.shadowColor = `rgba(227, 107, 74, ${glow})`;
      ctx.shadowBlur = 12;
    }
    roundRect(ctx, tab.x, tab.y, tab.w, tab.h, 6);
    ctx.fillStyle = pulse === tab.edge ? "#e36b4a" : "#e7d3ae";
    ctx.fill();
    ctx.restore();
  }
  void tile;
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  board: Board,
  opts: SceneOpts,
): Layout {
  ctx.clearRect(0, 0, width, height);
  const layout = layoutBoard(width, height, board);
  const { originX, originY, boardW, boardH, tile } = layout;

  drawPaperSheet(ctx, originX - 8, originY - 8, boardW + 16, boardH + 16);

  const fold = opts.fold;
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (fold && isMovingCell(board, fold.edge, r, c) && fold.t < 1) continue;
      const x = originX + c * tile;
      const y = originY + r * tile;
      drawCell(ctx, board.cells[r][c], x, y, tile, true, opts.time, Boolean(opts.run));
      if (opts.highlightWindows && board.cells[r][c].layers.some((layer) => layer.window)) {
        ctx.save();
        ctx.strokeStyle = `rgba(227, 107, 74, ${0.55 + Math.sin(opts.time / 180) * 0.3})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 4, y + 4, tile - 8, tile - 8);
        ctx.restore();
      }
    }
  }

  if (fold && fold.t < 1) drawFoldFlap(ctx, layout, fold);

  if (opts.run) drawRunners(ctx, layout, opts.run, opts.time);

  drawTabs(ctx, layout, board, opts.hintEdge ?? opts.pulse ?? null, opts.time);
  return layout;
}

function isMovingCell(board: Board, edge: Edge, r: number, c: number): boolean {
  if (edge === "W") return c === 0;
  if (edge === "E") return c === board.cols - 1;
  if (edge === "N") return r === 0;
  return r === board.rows - 1;
}

function drawFoldFlap(ctx: CanvasRenderingContext2D, layout: Layout, fold: FoldAnim): void {
  const { board, edge, t } = fold;
  const { originX, originY, tile } = layout;
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const cos = Math.cos(eased * Math.PI);

  ctx.save();
  ctx.shadowColor = "rgba(40, 24, 12, 0.34)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  if (edge === "E" || edge === "W") {
    const movingCol = edge === "W" ? 0 : board.cols - 1;
    const hingeX = edge === "W" ? originX + tile : originX + (board.cols - 1) * tile;
    const scale = edge === "E" ? cos : -cos;
    for (let r = 0; r < board.rows; r++) {
      const y = originY + r * tile;
      ctx.save();
      ctx.translate(hingeX, y);
      ctx.scale(scale || 0.001, 1);
      drawCell(ctx, board.cells[r][movingCol], 0, 0, tile, true);
      ctx.restore();
    }
  } else {
    const movingRow = edge === "N" ? 0 : board.rows - 1;
    const hingeY = edge === "N" ? originY + tile : originY + (board.rows - 1) * tile;
    const scale = edge === "S" ? cos : -cos;
    for (let c = 0; c < board.cols; c++) {
      const x = originX + c * tile;
      ctx.save();
      ctx.translate(x, hingeY);
      ctx.scale(1, scale || 0.001);
      drawCell(ctx, board.cells[movingRow][c], 0, 0, tile, true);
      ctx.restore();
    }
  }
  ctx.strokeStyle = "rgba(90, 64, 36, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (edge === "E" || edge === "W") {
    const hingeX = edge === "W" ? originX + tile : originX + (board.cols - 1) * tile;
    ctx.moveTo(hingeX, originY);
    ctx.lineTo(hingeX, originY + board.rows * tile);
  } else {
    const hingeY = edge === "N" ? originY + tile : originY + (board.rows - 1) * tile;
    ctx.moveTo(originX, hingeY);
    ctx.lineTo(originX + board.cols * tile, hingeY);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRunners(ctx: CanvasRenderingContext2D, layout: Layout, run: RunAnim, time: number): void {
  run.paths.forEach((path, i) => {
    if (path.length === 0) return;
    const id = run.ids[i];
    const color = COURIER_COLORS[(id - 1) % COURIER_COLORS.length];
    const delay = i * 0.12;
    const localT = Math.max(0, Math.min(1, (run.t - delay) / Math.max(0.2, 1 - delay)));
    const travel = localT * Math.max(0, path.length - 1);
    const idx = Math.min(Math.max(0, path.length - 2), Math.floor(travel));
    const local = path.length === 1 ? 1 : travel - idx;
    const a = path[Math.max(0, idx)] ?? path[0];
    const b = path[Math.min(path.length - 1, idx + 1)] ?? a;
    const x = layout.originX + (a.c + (b.c - a.c) * local + 0.5) * layout.tile;
    const y = layout.originY + (a.r + (b.r - a.r) * local + 0.55) * layout.tile;
    const hopScale = (id - 1) % 3 === 0 ? 9 : (id - 1) % 3 === 1 ? 7 : 5;
    const hop = Math.abs(Math.sin(localT * Math.PI * Math.max(1, path.length - 1))) * hopScale;
    drawAnimal(ctx, id, x, y, Math.max(1, layout.tile / 70), hop, time);
    if (!run.reached[i] && run.t >= 1) {
      ctx.strokeStyle = "#a33";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 16);
      ctx.lineTo(x + 8, y + 4);
      ctx.stroke();
    }
    void color;
  });
}

export function drawTown(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  placed: Array<{ id: string; slot: number }>,
  time: number,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#f3e4c4";
  ctx.fillRect(0, 0, width, height);
  const ground = height * 0.78;
  ctx.fillStyle = "#d9c39a";
  ctx.fillRect(0, ground, width, height - ground);

  for (let slot = 0; slot < 12; slot++) {
    const col = slot % 4;
    const row = Math.floor(slot / 4);
    const x = width * 0.16 + col * (width * 0.22);
    const y = ground - 16 - row * 62;
    ctx.strokeStyle = "rgba(90, 64, 36, 0.18)";
    ctx.strokeRect(x - 22, y - 46, 44, 50);
    const item = placed.find((p) => p.slot === slot);
    if (!item) continue;
    if (item.id === "fox" || item.id === "bunny" || item.id === "owl") {
      const id = item.id === "fox" ? 1 : item.id === "bunny" ? 2 : 3;
      drawAnimal(ctx, id, x, y - 8, 1.3, Math.sin(time / 280 + slot) * 2, time);
    } else {
      drawTownPiece(ctx, x, y, item.id, time);
    }
  }
}

function drawTownPiece(ctx: CanvasRenderingContext2D, x: number, y: number, id: string, time: number): void {
  const colors: Record<string, string> = {
    stall: "#e36b4a",
    house: "#c4922a",
    bakery: "#d9844a",
    tower: "#2f7d78",
    fountain: "#5b8def",
    lantern: "#e0b14a",
    cart: "#8a5a3a",
    banner: "#c45c7a",
  };
  ctx.save();
  ctx.translate(x, y + Math.sin(time / 500) * 1.1);
  ctx.fillStyle = "#f7edd6";
  ctx.fillRect(-16, -32, 32, 32);
  ctx.fillStyle = colors[id] ?? "#c4922a";
  ctx.beginPath();
  ctx.moveTo(-20, -32);
  ctx.lineTo(0, -48);
  ctx.lineTo(20, -32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2c3544";
  ctx.fillRect(-4, -12, 8, 12);
  ctx.restore();
}

export { visibleRoads };
