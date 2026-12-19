// Power-up drops, timers and level scoring (pure).
import { POWER_TIME, FIRE_TIME, MAX_LIVES } from '../core/consts';

export type PowerId = 'wide_paddle' | 'multi_ball' | 'laser' | 'slow_ball' | 'sticky_ball' | 'extra_life' | 'shrink_paddle' | 'fire_ball';
export const TIMED: PowerId[] = ['wide_paddle', 'laser', 'slow_ball', 'sticky_ball', 'shrink_paddle', 'fire_ball'];

export const DROP_CHANCE = 0.12;
export const FIRE_CHANCE = 0.03;
const WEIGHTS: [PowerId, number][] = [
  ['wide_paddle', 18], ['multi_ball', 17], ['laser', 14], ['slow_ball', 13], ['sticky_ball', 12], ['extra_life', 7], ['shrink_paddle', 19],
];

export const POWER_LABEL: Record<PowerId, string> = {
  wide_paddle: 'מחבט רחב', multi_ball: 'כדורים נוספים', laser: 'לייזר', slow_ball: 'כדור איטי',
  sticky_ball: 'כדור דביק', extra_life: 'חיים נוספים', shrink_paddle: 'מחבט מתכווץ', fire_ball: 'כדור אש',
};

/** One roll per broken brick: 3% fire ball, then 12% for a regular power-up. */
export function rollDrop(rnd: () => number): PowerId | null {
  const r = rnd();
  if (r < FIRE_CHANCE) return 'fire_ball';
  if (r < FIRE_CHANCE + DROP_CHANCE) {
    const total = WEIGHTS.reduce((a, [, w]) => a + w, 0);
    let t = rnd() * total;
    for (const [id, w] of WEIGHTS) { if ((t -= w) < 0) return id; }
    return WEIGHTS[0][0];
  }
  return null;
}

/** Active timed effects. wide and shrink cancel each other; laser and sticky can stack with size. */
export class Powers {
  t: Partial<Record<PowerId, number>> = {};

  apply(id: PowerId, lives: number): { lives: number; extraBalls: number } {
    let extraBalls = 0;
    if (id === 'extra_life') return { lives: Math.min(MAX_LIVES, lives + 1), extraBalls };
    if (id === 'multi_ball') return { lives, extraBalls: 2 };
    if (id === 'wide_paddle') delete this.t.shrink_paddle;
    if (id === 'shrink_paddle') delete this.t.wide_paddle;
    this.t[id] = id === 'fire_ball' ? FIRE_TIME : POWER_TIME;
    return { lives, extraBalls };
  }
  update(dt: number): PowerId[] {
    const ended: PowerId[] = [];
    for (const k of Object.keys(this.t) as PowerId[]) {
      this.t[k]! -= dt;
      if (this.t[k]! <= 0) { delete this.t[k]; ended.push(k); }
    }
    return ended;
  }
  has(id: PowerId) { return (this.t[id] || 0) > 0; }
  left(id: PowerId) { return this.t[id] || 0; }
  total(id: PowerId) { return id === 'fire_ball' ? FIRE_TIME : POWER_TIME; }
  clear() { this.t = {}; }
  active(): PowerId[] { return (Object.keys(this.t) as PowerId[]).filter((k) => this.has(k)); }
  paddleScale(): number { return this.has('wide_paddle') ? 1.45 : this.has('shrink_paddle') ? 0.62 : 1; }
}

export const BRICK_POINTS = { normal: 100, hard: 250, explosive: 150, crack: 40 } as const;

/** Combo: every brick broken without the ball touching the paddle adds 10%, up to x3. */
export const comboMult = (combo: number) => Math.min(3, 1 + combo * 0.1);

export function parTime(breakableCount: number) { return 25 + breakableCount * 2.4; }

export interface LevelStats { time: number; livesLost: number; paddleHits: number; productiveHits: number; breakable: number; score: number }

export function accuracy(s: LevelStats): number {
  const shots = s.paddleHits + s.livesLost;
  if (shots <= 0) return 1;
  return Math.max(0, Math.min(1, (s.productiveHits + 1) / (shots + 1)));
}

export function timeBonus(s: LevelStats): number {
  const left = parTime(s.breakable) - s.time;
  return Math.max(0, Math.round((left * 60) / 10) * 10);
}

/** 3 stars: no lives lost and inside par time. Each lost life or a slow finish costs a star (min 1). */
export function starsFor(s: LevelStats): number {
  let st = 3 - Math.min(2, s.livesLost);
  if (s.time > parTime(s.breakable) * 1.6) st -= 1;
  return Math.max(1, st);
}
