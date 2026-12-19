import { describe, it, expect } from 'vitest';
import { circleRect, paddleBounce, normalizeVelocity, rampedSpeed, stepBall, reflect, MIN_VY_RATIO } from '../src/logic/physics';
import { parseLevel, hitBrick, levelCleared, remainingBreakable, validateLevel, unreachableBricks, difficultyScore, type LevelDef } from '../src/logic/bricks';
import { rollDrop, Powers, starsFor, accuracy, timeBonus, comboMult, DROP_CHANCE, FIRE_CHANCE } from '../src/logic/powerups';
import desert from '../src/levels/desert.json';
import military from '../src/levels/military.json';
import factory from '../src/levels/factory.json';
import snow from '../src/levels/snow.json';

const worlds: [string, LevelDef[]][] = [['desert', desert], ['military', military], ['factory', factory], ['snow', snow]];

describe('levels', () => {
  it('has 4 worlds x 10 levels', () => {
    for (const [, ls] of worlds) expect(ls.length).toBe(10);
  });
  it('every level is valid, has breakable bricks and all of them are reachable', () => {
    for (const [w, ls] of worlds) ls.forEach((l, i) => {
      expect(validateLevel(l), `${w} ${i + 1}`).toBeNull();
      expect(remainingBreakable(parseLevel(l)), `${w} ${i + 1}`).toBeGreaterThan(0);
      expect(unreachableBricks(l), `${w} ${i + 1} ${l.name}`).toEqual([]);
    });
  });
  it('difficulty rises from world 1 to world 4', () => {
    const avg = (ls: LevelDef[]) => ls.reduce((a, l) => a + difficultyScore(l), 0) / ls.length;
    const a = worlds.map(([, ls]) => avg(ls));
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeGreaterThan(a[i - 1]);
  });
  it('reachability catches a sealed metal box', () => {
    expect(unreachableBricks({ name: 't', rows: ['.MMM...', '.M1M...', '.MMM...'] })).toEqual(['1,2']);
  });
});

describe('physics', () => {
  it('circle-rect detects overlap and pushes out of the nearest side', () => {
    const c = circleRect(50, 95, 10, { x: 0, y: 100, w: 100, h: 20 });
    expect(c).not.toBeNull();
    expect(c!.ny).toBeCloseTo(-1);
    expect(c!.depth).toBeCloseTo(5);
    expect(circleRect(50, 50, 10, { x: 0, y: 100, w: 100, h: 20 })).toBeNull();
  });
  it('reflect only flips velocity moving into the surface', () => {
    expect(reflect({ x: 3, y: 4 }, 0, -1)).toEqual({ x: 3, y: -4 });
    expect(reflect({ x: 3, y: 4 }, 0, 1)).toEqual({ x: 3, y: 4 });
    expect(reflect({ x: 3, y: -4 }, 0, 1)).toEqual({ x: 3, y: 4 });
  });
  it('paddle bounce angle follows the hit position', () => {
    const mid = paddleBounce(100, 100, 200, 500);
    expect(mid.x).toBeCloseTo(0);
    expect(mid.y).toBeCloseTo(-500);
    const right = paddleBounce(190, 100, 200, 500);
    const left = paddleBounce(10, 100, 200, 500);
    expect(right.x).toBeGreaterThan(300);
    expect(left.x).toBeLessThan(-300);
    expect(right.y).toBeLessThan(0);
    expect(Math.hypot(right.x, right.y)).toBeCloseTo(500);
  });
  it('velocity keeps a minimum vertical component and exact speed', () => {
    const v = normalizeVelocity({ x: 100, y: 1 }, 600);
    expect(Math.abs(v.y)).toBeGreaterThanOrEqual(600 * MIN_VY_RATIO - 1e-6);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(600);
  });
  it('speed ramps up gradually, is capped and slowed by slow_ball', () => {
    expect(rampedSpeed(600, 0, 0, false)).toBe(600);
    expect(rampedSpeed(600, 60, 10, false)).toBeGreaterThan(600);
    expect(rampedSpeed(600, 10000, 1000, false)).toBe(900);
    expect(rampedSpeed(600, 0, 0, true)).toBeLessThan(600);
  });
  it('ball bounces off walls and a brick, and is not tunnelling at high speed', () => {
    const rects = [{ x: 0, y: 0, w: 100, h: 30 }];
    const r = stepBall({ x: 50, y: 200 }, { x: 0, y: -3000 }, 10, 0.1, rects, () => true, { l: -1000, r: 1000, t: -1000 });
    expect(r.hits).toEqual([0]);
    expect(r.vel.y).toBeGreaterThan(0);
    expect(r.pos.y).toBeGreaterThan(30);
    const w = stepBall({ x: 15, y: 100 }, { x: -500, y: -100 }, 10, 0.05, [], () => true, { l: 0, r: 200, t: 0 });
    expect(w.vel.x).toBeGreaterThan(0);
    expect(w.wall).toBe('l');
  });
  it('fire ball passes through bricks (not solid) but still reports the hits', () => {
    const rects = [{ x: 0, y: 100, w: 100, h: 30 }, { x: 0, y: 40, w: 100, h: 30 }];
    const r = stepBall({ x: 50, y: 200 }, { x: 0, y: -1000 }, 10, 0.2, rects, () => false, { l: -1000, r: 1000, t: -1000 });
    expect(r.hits.sort()).toEqual([0, 1]);
    expect(r.vel.y).toBeLessThan(0);
  });
});

describe('bricks', () => {
  it('normal breaks in one hit, hard needs two and cracks first, metal never breaks', () => {
    const b = parseLevel({ name: 't', rows: ['1HM....'] });
    expect(hitBrick(b, b[0]).destroyed.length).toBe(1);
    const h1 = hitBrick(b, b[1]);
    expect(h1.cracked).toBe(b[1]);
    expect(b[1].alive).toBe(true);
    expect(hitBrick(b, b[1]).destroyed).toEqual([b[1]]);
    for (let i = 0; i < 10; i++) expect(hitBrick(b, b[2]).metal).toBe(true);
    expect(b[2].alive).toBe(true);
    expect(levelCleared(b)).toBe(true);
  });
  it('fire (force) destroys a hard brick in one hit', () => {
    const b = parseLevel({ name: 't', rows: ['H......'] });
    expect(hitBrick(b, b[0], true).destroyed.length).toBe(1);
  });
  it('explosive breaks its 3x3 neighbours, including hard bricks, but not metal', () => {
    const b = parseLevel({ name: 't', rows: ['1H1....', '1XM....', '111.1..'] });
    const r = hitBrick(b, b.find((x) => x.kind === 'explosive')!);
    expect(r.explosions.length).toBe(1);
    expect(b.filter((x) => x.alive).map((x) => x.kind)).toEqual(['metal_unbreakable', 'normal_1']);
  });
  it('explosives chain', () => {
    const b = parseLevel({ name: 't', rows: ['X.X.X.X', '.X.X.X.', '1111111'] });
    const r = hitBrick(b, b[0]);
    expect(r.explosions.length).toBe(7);
    expect(remainingBreakable(b)).toBe(0);
  });
});

describe('power-ups', () => {
  it('drop rates are about 12% regular + 3% fire', () => {
    let s = 12345;
    const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let fire = 0, other = 0;
    const N = 200000;
    for (let i = 0; i < N; i++) { const d = rollDrop(rnd); if (d === 'fire_ball') fire++; else if (d) other++; }
    expect(fire / N).toBeCloseTo(FIRE_CHANCE, 2);
    expect(other / N).toBeCloseTo(DROP_CHANCE, 2);
  });
  it('timed effects last 12s (fire 8s); wide and shrink cancel each other', () => {
    const p = new Powers();
    p.apply('wide_paddle', 3);
    expect(p.paddleScale()).toBeGreaterThan(1);
    p.apply('shrink_paddle', 3);
    expect(p.has('wide_paddle')).toBe(false);
    expect(p.paddleScale()).toBeLessThan(1);
    p.apply('fire_ball', 3);
    expect(p.update(7.9)).toEqual([]);
    expect(p.update(0.2)).toEqual(['fire_ball']);
    expect(p.update(4)).toEqual(['shrink_paddle']);
  });
  it('extra life is capped and multi ball asks for 2 more balls', () => {
    const p = new Powers();
    expect(p.apply('extra_life', 3).lives).toBe(4);
    expect(p.apply('extra_life', 5).lives).toBe(5);
    expect(p.apply('multi_ball', 3).extraBalls).toBe(2);
  });
  it('stars, accuracy, time bonus and combo', () => {
    const base = { time: 30, livesLost: 0, paddleHits: 10, productiveHits: 9, breakable: 20, score: 0 };
    expect(starsFor(base)).toBe(3);
    expect(starsFor({ ...base, livesLost: 1 })).toBe(2);
    expect(starsFor({ ...base, livesLost: 3 })).toBe(1);
    expect(starsFor({ ...base, time: 1000 })).toBe(2);
    expect(accuracy(base)).toBeCloseTo(10 / 11);
    expect(timeBonus(base)).toBeGreaterThan(0);
    expect(timeBonus({ ...base, time: 1000 })).toBe(0);
    expect(comboMult(0)).toBe(1);
    expect(comboMult(100)).toBe(3);
  });
});
