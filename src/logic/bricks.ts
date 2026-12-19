// Brick grid model (pure): parsing level rows, hits, explosive chains, win condition, reachability check.
import { COLS, MAX_ROWS } from '../core/consts';

export type BrickKind = 'normal_1' | 'normal_2' | 'normal_3' | 'normal_4' | 'hard' | 'metal_unbreakable' | 'explosive';

export interface Brick {
  id: number;
  col: number;
  row: number;
  kind: BrickKind;
  hp: number; // hard: 2, normal/explosive: 1, metal: Infinity
  alive: boolean;
}

export interface LevelDef { name: string; rows: string[] }

const CHAR: Record<string, BrickKind> = {
  '1': 'normal_1', '2': 'normal_2', '3': 'normal_3', '4': 'normal_4',
  H: 'hard', M: 'metal_unbreakable', X: 'explosive',
};

export function validateLevel(l: LevelDef): string | null {
  if (!l.rows.length || l.rows.length > MAX_ROWS) return `rows ${l.rows.length}`;
  for (const r of l.rows) {
    if (r.length !== COLS) return `row "${r}" length ${r.length}`;
    for (const c of r) if (c !== '.' && !CHAR[c]) return `bad char ${c}`;
  }
  return null;
}

export function parseLevel(l: LevelDef): Brick[] {
  const out: Brick[] = [];
  l.rows.forEach((r, row) => {
    [...r].forEach((c, col) => {
      const kind = CHAR[c];
      if (!kind) return;
      out.push({ id: out.length, col, row, kind, hp: kind === 'hard' ? 2 : kind === 'metal_unbreakable' ? Infinity : 1, alive: true });
    });
  });
  return out;
}

export const breakable = (b: Brick) => b.kind !== 'metal_unbreakable';

export interface HitResult {
  destroyed: Brick[]; // in order (the hit brick first, then the chain)
  cracked: Brick | null; // hard brick that went to its cracked state
  metal: boolean;
  explosions: Brick[]; // explosive bricks that went off
}

/** Apply one hit (ball, laser or fire). `force` destroys hard bricks in one hit (fire ball). */
export function hitBrick(bricks: Brick[], b: Brick, force = false): HitResult {
  const res: HitResult = { destroyed: [], cracked: null, metal: false, explosions: [] };
  if (!b.alive) return res;
  if (b.kind === 'metal_unbreakable') { res.metal = true; return res; }
  b.hp -= force ? b.hp : 1;
  if (b.hp > 0) { res.cracked = b; return res; }
  destroy(bricks, b, res);
  return res;
}

function destroy(bricks: Brick[], b: Brick, res: HitResult) {
  if (!b.alive) return;
  b.alive = false;
  b.hp = 0;
  res.destroyed.push(b);
  if (b.kind === 'explosive') {
    res.explosions.push(b);
    // 3x3 blast: every breakable neighbour breaks (hard bricks too), explosives chain
    for (const n of bricks) {
      if (!n.alive || n.kind === 'metal_unbreakable') continue;
      if (Math.abs(n.col - b.col) <= 1 && Math.abs(n.row - b.row) <= 1) destroy(bricks, n, res);
    }
  }
}

export const remainingBreakable = (bricks: Brick[]) => bricks.filter((b) => b.alive && breakable(b)).length;
export const totalBreakable = (bricks: Brick[]) => bricks.filter(breakable).length;
export const levelCleared = (bricks: Brick[]) => remainingBreakable(bricks) === 0;

/** Every breakable brick must be reachable from open space without passing through metal. */
export function unreachableBricks(l: LevelDef): string[] {
  const rows = l.rows.length;
  const cell = (r: number, c: number) => l.rows[r][c];
  const seen = new Set<string>();
  const q: [number, number][] = [];
  // open space: below the last row and the gap above the first row (the grid touches the side walls)
  for (let c = 0; c < COLS; c++) { q.push([rows, c]); q.push([-1, c]); }
  while (q.length) {
    const [r, c] = q.pop()!;
    const k = `${r},${c}`;
    if (seen.has(k)) continue;
    seen.add(k);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= COLS) continue;
      if (cell(nr, nc) === 'M') continue;
      q.push([nr, nc]);
    }
  }
  const bad: string[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    const ch = cell(r, c);
    if (ch !== '.' && ch !== 'M' && !seen.has(`${r},${c}`)) bad.push(`${r},${c}`);
  }
  return bad;
}

/** Ball can travel through gaps: the gap between the top row and the ceiling must stay open for a path
 *  over the top, so a full metal row on top is fine but a sealed metal box is not (checked above). */
export function difficultyScore(l: LevelDef): number {
  let s = 0;
  for (const r of l.rows) for (const c of r) s += c === 'H' ? 2 : c === 'M' ? 1.5 : c === 'X' ? -0.5 : c === '.' ? 0 : 1;
  return s;
}
