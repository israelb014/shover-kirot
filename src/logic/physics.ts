// Pure ball physics (no Phaser): circle vs. rectangle, paddle bounce angle, speed ramp.
export interface Vec { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number } // x,y = top-left

export const MAX_BOUNCE_DEG = 62; // angle from vertical at the paddle edge
export const MIN_VY_RATIO = 0.28; // never let the ball travel almost horizontally

/** Closest-point test. Returns the push-out normal and depth, or null if not touching. */
export function circleRect(cx: number, cy: number, r: number, rc: Rect): { nx: number; ny: number; depth: number } | null {
  const px = Math.max(rc.x, Math.min(cx, rc.x + rc.w));
  const py = Math.max(rc.y, Math.min(cy, rc.y + rc.h));
  const dx = cx - px, dy = cy - py;
  const d2 = dx * dx + dy * dy;
  if (d2 > r * r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: dx / d, ny: dy / d, depth: r - d };
  }
  // centre inside the rectangle: push out along the shallowest side
  const l = cx - rc.x, rr = rc.x + rc.w - cx, t = cy - rc.y, b = rc.y + rc.h - cy;
  const m = Math.min(l, rr, t, b);
  if (m === t) return { nx: 0, ny: -1, depth: t + r };
  if (m === b) return { nx: 0, ny: 1, depth: b + r };
  if (m === l) return { nx: -1, ny: 0, depth: l + r };
  return { nx: 1, ny: 0, depth: rr + r };
}

/** Reflect velocity on a normal (only if moving into it). Corner normals are snapped to the main axis
 *  unless the hit is really on the corner, which keeps brick rows from producing odd angles. */
export function reflect(v: Vec, nx: number, ny: number): Vec {
  const dot = v.x * nx + v.y * ny;
  if (dot >= 0) return v;
  return { x: v.x - 2 * dot * nx, y: v.y - 2 * dot * ny };
}

export function axisNormal(nx: number, ny: number): { nx: number; ny: number } {
  if (Math.abs(nx) > 0.92) return { nx: Math.sign(nx), ny: 0 };
  if (Math.abs(ny) > 0.92) return { nx: 0, ny: Math.sign(ny) };
  return { nx, ny };
}

/** Paddle bounce: the hit offset (-1 left edge .. 1 right edge) sets the outgoing angle. */
export function paddleBounce(hitX: number, paddleX: number, paddleW: number, speed: number): Vec {
  const off = Math.max(-1, Math.min(1, (hitX - paddleX) / (paddleW / 2)));
  const a = (off * MAX_BOUNCE_DEG * Math.PI) / 180;
  return { x: Math.sin(a) * speed, y: -Math.cos(a) * speed };
}

/** Keep a minimum vertical component and the exact speed. */
export function normalizeVelocity(v: Vec, speed: number): Vec {
  const len = Math.hypot(v.x, v.y) || 1;
  let x = (v.x / len) * speed, y = (v.y / len) * speed;
  const minVy = speed * MIN_VY_RATIO;
  if (Math.abs(y) < minVy) {
    y = (y < 0 ? -1 : 1) * minVy;
    x = Math.sign(x || 1) * Math.sqrt(Math.max(0, speed * speed - y * y));
  }
  return { x, y };
}

/** Speed ramps up with time in the level and with paddle hits, capped at +50%. */
export function rampedSpeed(base: number, seconds: number, paddleHits: number, slow: boolean): number {
  const k = Math.min(1.5, 1 + seconds * 0.0018 + paddleHits * 0.004);
  return base * k * (slow ? 0.68 : 1);
}

/** Moves a circle through a list of rectangles in small sub-steps. Returns the indices hit (in order)
 *  and the final position/velocity. `solid(i)` decides whether rect i reflects the ball (fire ball passes through). */
export function stepBall(
  pos: Vec, vel: Vec, r: number, dt: number, rects: Rect[],
  solid: (i: number) => boolean,
  bounds: { l: number; r: number; t: number },
): { pos: Vec; vel: Vec; hits: number[]; wall: 'l' | 'r' | 't' | null } {
  const dist = Math.hypot(vel.x, vel.y) * dt;
  const n = Math.max(1, Math.ceil(dist / (r * 0.4)));
  let p = { ...pos }, v = { ...vel };
  const hits: number[] = [];
  let wall: 'l' | 'r' | 't' | null = null;
  for (let s = 0; s < n; s++) {
    p.x += (v.x * dt) / n;
    p.y += (v.y * dt) / n;
    if (p.x - r < bounds.l) { p.x = bounds.l + r; if (v.x < 0) v.x = -v.x; wall = 'l'; }
    if (p.x + r > bounds.r) { p.x = bounds.r - r; if (v.x > 0) v.x = -v.x; wall = 'r'; }
    if (p.y - r < bounds.t) { p.y = bounds.t + r; if (v.y < 0) v.y = -v.y; wall = 't'; }
    let bounced = false;
    for (let i = 0; i < rects.length; i++) {
      if (hits.includes(i) && !solid(i)) continue;
      const c = circleRect(p.x, p.y, r, rects[i]);
      if (!c) continue;
      if (!hits.includes(i)) hits.push(i);
      if (solid(i) && !bounced) {
        const an = axisNormal(c.nx, c.ny);
        p.x += c.nx * c.depth;
        p.y += c.ny * c.depth;
        v = reflect(v, an.nx, an.ny);
        bounced = true; // one reflection per sub-step: two touching bricks act like one wall
      } else if (solid(i)) {
        p.x += c.nx * c.depth;
        p.y += c.ny * c.depth;
      }
    }
  }
  return { pos: p, vel: v, hits, wall };
}
