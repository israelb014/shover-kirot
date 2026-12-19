import Phaser from 'phaser';
import {
  W, H, PLAY_L, PLAY_R, PLAY_T, GRID_T, CELL_W, CELL_H, BRICK_W, BRICK_H, BRICK_ART_W, BRICK_ART_H, PADDLE_Y, DEATH_Y, BALL_R, PADDLE_W,
  LIVES, WORLDS, WORLD_IDS, levelLabel, type WorldId, type WorldDef,
} from '../core/consts';
import { parseLevel, hitBrick, remainingBreakable, totalBreakable, type Brick, type LevelDef, type HitResult } from '../logic/bricks';
import { stepBall, paddleBounce, normalizeVelocity, rampedSpeed, MAX_BOUNCE_DEG, type Rect } from '../logic/physics';
import { rollDrop, Powers, POWER_LABEL, BRICK_POINTS, comboMult, type PowerId, type LevelStats, timeBonus, starsFor, accuracy } from '../logic/powerups';
import { backdrop, ambient, icePillars } from '../fx/backdrop';
import { fx, sampleFrame } from '../fx/quality';
import { FRAG_LAYOUT } from './Boot';
import { ATLAS, txt, fmt, slice, Ring, FONT } from '../ui/kit';
import { sfx, music } from '../core/audio';
import { input } from '../core/input';
import { debug, vibrate, isTouchDevice } from '../core/platform';
import desert from '../levels/desert.json';
import military from '../levels/military.json';
import factory from '../levels/factory.json';
import snow from '../levels/snow.json';

export const LEVELS: LevelDef[] = [...desert, ...military, ...factory, ...snow];

interface Ball {
  x: number; y: number; vx: number; vy: number;
  img: Phaser.GameObjects.Image;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
  stuck: boolean; stuckOff: number; stuckT: number;
  touched: boolean; dead: boolean;
}
interface Capsule { id: PowerId; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; vy: number; t: number }
interface Beam { x: number; y: number; img: Phaser.GameObjects.Image; dead: boolean }
interface Frag { img: Phaser.GameObjects.Image; vx: number; vy: number; va: number; life: number }

// simple seeded RNG so bot runs are reproducible
function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class GameScene extends Phaser.Scene {
  levelIdx = 0;
  world!: WorldDef;
  wid!: WorldId;
  bricks: Brick[] = [];
  brickImg = new Map<number, Phaser.GameObjects.Image>();
  brickGlow = new Map<number, Phaser.GameObjects.Image>();
  rects: Rect[] = [];
  balls: Ball[] = [];
  capsules: Capsule[] = [];
  beams: Beam[] = [];
  frags: Frag[] = [];
  fragPool: Phaser.GameObjects.Image[] = [];
  paddle!: Phaser.GameObjects.Image;
  paddleGlow!: Phaser.GameObjects.Image;
  px = W / 2;
  pVel = 0;
  sq = { x: 1, y: 1 };
  powers = new Powers();
  lives = LIVES;
  score = 0;
  shownScore = 0;
  combo = 0;
  elapsed = 0;
  paddleHits = 0;
  productive = 0;
  livesLost = 0;
  breakableTotal = 0;
  phase: 'intro' | 'play' | 'won' | 'lost' = 'intro';
  hitStop = 0;
  laserCd = 0;
  idleT = 0;
  rnd: () => number = Math.random;
  dragging: { id: number; startX: number; paddleX: number; moved: boolean; t: number } | null = null;
  mouseTarget: number | null = null;
  // fx
  dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  fire!: Phaser.GameObjects.Particles.ParticleEmitter;
  smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  // hud
  hud!: Phaser.GameObjects.Container;
  hudRing!: Ring;
  hudScore!: Phaser.GameObjects.Text;
  hudLevel!: Phaser.GameObjects.Text;
  hearts: Phaser.GameObjects.Image[] = [];
  heartRow!: Phaser.GameObjects.Container;
  timerIcons = new Map<PowerId, { c: Phaser.GameObjects.Container; ring: Ring }>();
  hint?: Phaser.GameObjects.Text;
  bot = false;
  god = false;

  constructor() { super('Game'); }

  init(data: { level?: number }) {
    this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, data.level ?? 0));
    this.wid = WORLD_IDS[Math.floor(this.levelIdx / 10)];
    this.world = WORLDS[this.wid];
    this.bricks = []; this.brickImg.clear(); this.brickGlow.clear(); this.rects = [];
    this.balls = []; this.capsules = []; this.beams = []; this.frags = []; this.fragPool = [];
    this.powers = new Powers();
    this.lives = LIVES; this.score = 0; this.shownScore = 0; this.combo = 0; this.elapsed = 0;
    this.paddleHits = 0; this.productive = 0; this.livesLost = 0;
    this.phase = 'intro'; this.hitStop = 0; this.laserCd = 0; this.idleT = 0;
    this.px = W / 2; this.pVel = 0; this.sq = { x: 1, y: 1 };
    this.dragging = null; this.mouseTarget = null;
    this.timerIcons.clear(); this.hearts = [];
    this.rnd = debug.seed ? mulberry(debug.seed + this.levelIdx) : Math.random;
    this.bot = debug.bot;
    this.god = debug.god;
    (this as any)._leaving = false;
  }

  create() {
    this.cameras.main.fadeIn(380, 8, 6, 4);
    backdrop(this, this.wid, { darken: 1, pillars: this.wid === 'snow' });
    ambient(this, this.wid, -90, 60);
    if (this.wid === 'snow') icePillars(this, -85);
    music(this, this.wid);

    // particle emitters shared by all effects
    this.dust = this.add.particles(0, 0, 'fx_smoke', {
      speed: { min: 40, max: 220 }, angle: { min: 0, max: 360 }, lifespan: { min: 500, max: 1100 }, scale: { start: 0.25, end: 0.9 },
      alpha: { start: 0.6, end: 0 }, tint: this.world.dust, emitting: false,
    }).setDepth(22);
    this.sparks = this.add.particles(0, 0, 'fx_spark', {
      speed: { min: 300, max: 900 }, angle: { min: 0, max: 360 }, lifespan: { min: 200, max: 520 }, scaleX: { start: 0.7, end: 0.1 }, scaleY: 0.45,
      alpha: { start: 1, end: 0 }, tint: [this.world.spark, 0xffffff], blendMode: Phaser.BlendModes.ADD, emitting: false, gravityY: 900,
      emitCallback: (p: Phaser.GameObjects.Particles.Particle) => { p.rotation = Math.atan2(p.velocityY, p.velocityX); },
    } as any).setDepth(26);
    this.fire = this.add.particles(0, 0, 'fx_dot', {
      speed: { min: 150, max: 700 }, angle: { min: 0, max: 360 }, lifespan: { min: 300, max: 800 }, scale: { start: 1.6, end: 0.2 },
      alpha: { start: 1, end: 0 }, tint: [0xffe08a, 0xff9a2a, 0xff5a1a], blendMode: Phaser.BlendModes.ADD, emitting: false,
    }).setDepth(27);
    this.smoke = this.add.particles(0, 0, 'fx_smoke', {
      speed: { min: 40, max: 200 }, angle: { min: 0, max: 360 }, lifespan: { min: 900, max: 1600 }, scale: { start: 0.6, end: 2.2 },
      alpha: { start: 0.5, end: 0 }, tint: 0x3a3430, emitting: false,
    }).setDepth(21);

    this.buildBricks();
    this.buildPaddle();
    this.buildHud();
    this.newBall(true);
    for (const p of debug.power.split(',').filter(Boolean) as PowerId[]) this.applyPower(p, W / 2, PADDLE_Y);

    this.setupPointer();
    this.events.on(Phaser.Scenes.Events.RESUME, () => { input.clearAll(); this.cameras.main.postFX.clear(); this.hint?.setVisible(false); });

    // intro: bricks drop in, then play
    this.timeEvt(900, () => {
      this.phase = 'play';
      if (!this.bot) {
        this.hint = txt(this, W / 2, 780, isTouchDevice() ? 'הקישו כדי לשגר' : 'רווח או לחיצה כדי לשגר', 34, { color: '#fff6e0', stroke: '#1b130b', strokeW: 6 }).setDepth(90);
        this.tweens.add({ targets: this.hint, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
      }
    });
    this.exposeDebug();
  }
  private timeEvt(ms: number, cb: () => void) { this.time.delayedCall(ms, cb); }

  // ---------- building ----------
  buildBricks() {
    this.bricks = parseLevel(LEVELS[this.levelIdx]);
    this.breakableTotal = totalBreakable(this.bricks);
    for (const b of this.bricks) {
      const x = PLAY_L + b.col * CELL_W + CELL_W / 2;
      const y = GRID_T + b.row * CELL_H + CELL_H / 2;
      this.rects[b.id] = { x: x - BRICK_W / 2, y: y - BRICK_H / 2, w: BRICK_W, h: BRICK_H };
      if (b.kind === 'explosive' && fx.glow) {
        const g = this.add.image(x, y, 'fx_glow').setTint(this.wid === 'snow' ? 0x7fd8ff : 0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(BRICK_W * 1.6, BRICK_H * 2.2).setAlpha(0.45).setDepth(9);
        this.tweens.add({ targets: g, alpha: 0.85, duration: 600 + b.col * 40, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.brickGlow.set(b.id, g);
      }
      const img = this.add.image(x, y, ATLAS, `${this.wid}_${b.kind}`).setDisplaySize(BRICK_ART_W, BRICK_ART_H).setDepth(10);
      if (b.kind === 'explosive' && fx.bloom) img.postFX.addBloom(0xffffff, 1, 1, 1.1, 1.15, 3);
      // shadow under each brick for depth
      const sh = this.add.image(x + 6, y + 9, ATLAS, `${this.wid}_${b.kind}`).setDisplaySize(BRICK_ART_W, BRICK_ART_H).setTintFill(0x000000).setAlpha(0.35).setDepth(8);
      (img as any).shadow = sh;
      this.brickImg.set(b.id, img);
      // drop-in
      const d = (b.row * 60 + Math.abs(b.col - 3) * 35);
      img.setAlpha(0).setY(y - 60); sh.setAlpha(0);
      this.tweens.add({ targets: img, alpha: 1, y, duration: 420, delay: 120 + d, ease: 'Back.out' });
      this.tweens.add({ targets: sh, alpha: 0.35, duration: 420, delay: 220 + d });
    }
  }

  buildPaddle() {
    this.paddleGlow = this.add.image(this.px, PADDLE_Y + 10, 'fx_glow').setTint(this.world.accent).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.0).setDepth(29);
    // soft shadow on the ground
    (this as any).pShadow = this.add.image(this.px, PADDLE_Y + 70, 'fx_smoke').setTint(0x000000).setAlpha(0.45).setDisplaySize(300, 50).setDepth(28);
    this.paddle = this.add.image(this.px, PADDLE_Y, ATLAS, 'paddle_normal').setDepth(30);
    this.updatePaddleLook();
  }

  paddleW() { return PADDLE_W * this.powers.paddleScale(); }

  updatePaddleLook() {
    const laser = this.powers.has('laser');
    const wide = this.powers.has('wide_paddle');
    const frame = laser ? 'paddle_laser' : wide ? 'paddle_wide' : 'paddle_normal';
    if (this.paddle.frame.name !== frame) this.paddle.setFrame(frame);
    const w = this.paddleW();
    // the art has rounded caps; the visual is slightly wider than the collision box
    const vis = w * 1.06;
    const baseH = 92 * (0.82 + 0.18 * Math.min(1.2, this.powers.paddleScale()));
    const h = laser ? baseH * 1.05 : baseH;
    this.paddle.setDisplaySize(vis * this.sq.x, h * this.sq.y);
    this.paddle.x = this.px;
    this.paddle.y = PADDLE_Y + (1 - this.sq.y) * 20;
    this.paddleGlow.setPosition(this.px, PADDLE_Y + 8).setDisplaySize(vis * 1.5, 150);
    const sh = (this as any).pShadow as Phaser.GameObjects.Image;
    sh.setPosition(this.px, PADDLE_Y + 64).setDisplaySize(vis * 1.05, 46);
  }

  buildHud() {
    const d = this.world;
    const c = this.add.container(0, 0).setDepth(100);
    this.hud = c;
    const y = 70;
    const barL = 340, barR = 1620;
    const bar = slice(this, (barL + barR) / 2, y, 'button_small', barR - barL, 112, d.hudTint).setAlpha(d.hudAlpha);
    c.add(bar);
    const seg = (x: number, w: number) => {
      if (d.panels) c.add(slice(this, x, y, 'button_small', w, 78, d.hudPanelTint, 0.9).setAlpha(d.hudAlpha));
    };
    const div = (x: number) => {
      if (!d.panels) c.add(this.add.rectangle(x, y, 3, 56, 0x7a6448, 0.45));
    };
    const tc = { color: d.hudText, stroke: d.hudStroke, strokeW: 3, shadow: false } as const;
    // RTL: ring + level on the right, then score, lives, pause on the left
    seg(1330, 290); div(1180);
    this.hudLevel = txt(this, 1320, y - 1, `שלב ${levelLabel(this.levelIdx)}`, 42, tc);
    seg(985, 400); div(785);
    this.hudScore = txt(this, 985, y - 1, 'ניקוד: 0', 42, { ...tc, color: d.scoreColor });
    seg(630, 290); div(475);
    const livesLabel = txt(this, 722, y - 1, 'חיים:', 38, tc);
    this.heartRow = this.add.container(600, y);
    seg(410, 104);
    const pauseBtn = this.add.image(410, y, ATLAS, 'icon_pause').setScale(54 / 97).setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.pause(); });
    this.hudRing = new Ring(this, 1548, y, 44, d.accent, d.ringTrack, 11, d.id === 'desert' ? '#3a2a1a' : '#ffffff', 26, d.id === 'desert' ? 0xfff4e2 : 0x000000);
    if (d.id === 'desert') this.hudRing.disc = 0xfff8ec;
    this.hudRing.draw();
    // stone collar behind the ring
    c.add([this.hudLevel, this.hudScore, livesLabel, this.heartRow, pauseBtn, this.hudRing]);
    this.renderHearts();
    this.updateHud();
    // HUD slides down
    c.y = -160;
    this.tweens.add({ targets: c, y: 0, duration: 520, ease: 'Back.out', delay: 200 });
  }

  renderHearts() {
    this.heartRow.removeAll(true);
    this.hearts = [];
    const n = this.lives;
    for (let i = 0; i < n; i++) {
      const h = this.add.image(0, 0, ATLAS, 'icon_heart').setScale(44 / 130);
      h.x = -i * 46;
      this.heartRow.add(h);
      this.hearts.push(h);
    }
    this.heartRow.x = 648 + Math.max(0, n - 3) * 10;
    if (n > 3) this.heartRow.setScale(3 / n + 0.12);
    else this.heartRow.setScale(1);
  }

  updateHud() {
    const broken = this.breakableTotal - remainingBreakable(this.bricks);
    this.hudRing.set(this.breakableTotal ? broken / this.breakableTotal : 0);
  }

  // ---------- balls ----------
  newBall(stuck: boolean, from?: Ball, angleDeg = 0): Ball {
    const img = this.add.image(this.px, PADDLE_Y - 60, ATLAS, 'ball_steel').setDepth(35);
    img.setScale((BALL_R * 2) / 162);
    const trail = this.add.particles(0, 0, 'fx_glow', {
      follow: img, lifespan: 260, scale: { start: 0.42, end: 0.05 }, alpha: { start: 0.5, end: 0 },
      tint: this.wid === 'snow' ? 0xcff3ff : 0xfff1d0, blendMode: Phaser.BlendModes.ADD, frequency: 14,
    }).setDepth(34);
    const b: Ball = { x: this.px, y: PADDLE_Y - 44 - BALL_R, vx: 0, vy: 0, img, trail, stuck, stuckOff: 0, stuckT: 0, touched: false, dead: false };
    if (from) {
      const sp = Math.hypot(from.vx, from.vy) || this.speed();
      const a = Math.atan2(from.vx, -from.vy) + (angleDeg * Math.PI) / 180;
      b.x = from.x; b.y = from.y; b.vx = Math.sin(a) * sp; b.vy = -Math.abs(Math.cos(a) * sp);
      b.stuck = false;
      if (from.stuck) { b.x = this.px + angleDeg * 3; b.y = from.y; }
    }
    this.balls.push(b);
    this.styleBall(b);
    return b;
  }

  styleBall(b: Ball) {
    const fire = this.powers.has('fire_ball');
    const want = fire ? 'ball_fire' : 'ball_steel';
    if (b.img.frame.name !== want) {
      b.img.setFrame(want);
      if (fire) { b.img.setOrigin(0.5, 0.64).setScale((BALL_R * 2.9) / 203); if (fx.bloom) b.img.postFX.addBloom(0xffffff, 1, 1, 1.2, 1.3, 3); }
      else { b.img.setOrigin(0.5).setScale((BALL_R * 2) / 162).setRotation(0); b.img.postFX.clear(); }
      b.trail.setConfig({
        follow: b.img, lifespan: fire ? 420 : 260, scale: { start: fire ? 0.9 : 0.42, end: 0.05 }, alpha: { start: fire ? 0.9 : 0.5, end: 0 },
        tint: fire ? [0xffd27a, 0xff7a1a, 0xff3a10] : this.wid === 'snow' ? 0xcff3ff : 0xfff1d0, blendMode: Phaser.BlendModes.ADD, frequency: fire ? 8 : 14,
        speed: fire ? { min: 10, max: 60 } : 0,
      } as any);
    }
  }

  speed() {
    const base = this.world.baseSpeed * (1 + (this.levelIdx % 10) * 0.015);
    return rampedSpeed(base, this.elapsed, this.paddleHits, this.powers.has('slow_ball'));
  }

  launch(b: Ball) {
    if (!b.stuck) return;
    b.stuck = false;
    const off = b.stuckOff / (this.paddleW() / 2);
    const jitter = (this.rnd() - 0.5) * 0.25;
    const v = paddleBounce(this.px + (off + jitter) * this.paddleW() / 2 * 0.6, this.px, this.paddleW(), this.speed());
    b.vx = v.x; b.vy = v.y;
    this.hint?.destroy(); this.hint = undefined;
    sfx('hit', { volume: 0.6, rate: 1.2 });
  }

  // ---------- input ----------
  setupPointer() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'play' && this.phase !== 'intro') return;
      if (p.y < 140) return; // HUD
      if (p.wasTouch) this.dragging = { id: p.id, startX: p.x, paddleX: this.px, moved: false, t: this.elapsed };
      else { this.mouseTarget = p.x; this.fireAction(); }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragging && p.id === this.dragging.id) {
        const dx = p.x - this.dragging.startX;
        if (Math.abs(dx) > 12) this.dragging.moved = true;
        this.mouseTarget = this.dragging.paddleX + dx * 1.35;
      } else if (!p.wasTouch) this.mouseTarget = p.x;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.dragging && p.id === this.dragging.id) {
        if (!this.dragging.moved) this.fireAction();
        this.dragging = null;
      }
    });
  }

  fireAction() {
    if (this.phase !== 'play') return;
    let launched = false;
    for (const b of this.balls) if (b.stuck) { this.launch(b); launched = true; }
    if (!launched && this.powers.has('laser') && this.laserCd <= 0) this.shootLaser();
  }

  pause() {
    if (this.phase !== 'play' && this.phase !== 'intro') return;
    if (this.scene.isPaused()) return;
    sfx('click');
    if (fx.level === 2) this.cameras.main.postFX.addBlur(1, 2, 2, 1.2);
    this.scene.launch('Pause', { level: this.levelIdx, score: this.score, progress: this.hudRing.value, stars: this.liveStars() });
    this.scene.pause();
  }

  liveStars() {
    return starsFor(this.stats());
  }

  stats(): LevelStats {
    return { time: this.elapsed, livesLost: this.livesLost, paddleHits: this.paddleHits, productiveHits: this.productive, breakable: this.breakableTotal, score: this.score };
  }

  // ---------- main loop ----------
  update(_t: number, dtMs: number) {
    sampleFrame(dtMs);
    if (input.justDown('pause') && (this.phase === 'play' || this.phase === 'intro')) { input.consume('pause'); this.pause(); return; }
    const steps = debug.speed;
    const dt = Math.min(0.033, dtMs / 1000);
    for (let i = 0; i < steps; i++) this.step(dt);
    // score counter rolls up
    if (this.shownScore !== this.score) {
      this.shownScore += Math.ceil((this.score - this.shownScore) * 0.25);
      if (Math.abs(this.score - this.shownScore) < 3) this.shownScore = this.score;
      this.hudScore.setText(`ניקוד: ${fmt(this.shownScore)}`);
    }
    this.updateTimers();
  }

  step(dt: number) {
    this.updateFrags(dt);
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.movePaddle(dt);
    if (this.phase !== 'play') { this.followStuck(); return; }
    if (input.justDown('fire')) this.fireAction();
    if (this.bot) this.botThink();
    if (this.hitStop > 0) { this.hitStop -= dt; this.followStuck(); return; }
    this.elapsed += dt;

    const ended = this.powers.update(dt);
    if (ended.length) {
      this.updatePaddleLook();
      for (const b of this.balls) this.styleBall(b);
      if (ended.includes('sticky_ball')) for (const b of this.balls) if (b.stuck) this.launch(b);
    }
    // laser auto-fire
    this.laserCd -= dt;
    if (this.powers.has('laser') && this.laserCd <= 0 && (input.isDown('fire') || this.bot || this.elapsed % 1 < dt * 2)) {
      if (this.balls.every((b) => !b.stuck)) this.shootLaser();
    }

    this.moveBalls(dt);
    this.moveCapsules(dt);
    this.moveBeams(dt);
    this.followStuck();

    // anti-stall: a ball that never touches a brick for long gets nudged
    this.idleT += dt;
    if (this.idleT > 18) {
      this.idleT = 0;
      for (const b of this.balls) if (!b.stuck) {
        const a = Math.atan2(b.vx, b.vy) + (this.rnd() - 0.5) * 0.6;
        const sp = Math.hypot(b.vx, b.vy);
        b.vx = Math.sin(a) * sp; b.vy = Math.cos(a) * sp;
      }
    }
  }

  movePaddle(dt: number) {
    const half = this.paddleW() / 2;
    let target: number | null = null;
    const ax = input.padAxes.lx;
    if (input.isDown('left') || input.isDown('right') || Math.abs(ax) > 0.05) {
      const dir = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0) + ax;
      this.pVel = Phaser.Math.Linear(this.pVel, Phaser.Math.Clamp(dir, -1, 1) * 1750, Math.min(1, dt * 14));
      this.px += this.pVel * dt;
      this.mouseTarget = null;
    } else {
      this.pVel *= 0.6;
      if (this.mouseTarget !== null) target = this.mouseTarget;
    }
    if (this.bot && (this as any).botTarget !== undefined) target = (this as any).botTarget;
    if (target !== null) {
      const maxMove = (this.bot ? 3200 : 5200) * dt;
      this.px += Phaser.Math.Clamp(target - this.px, -maxMove, maxMove);
    }
    this.px = Phaser.Math.Clamp(this.px, PLAY_L + half, PLAY_R - half);
    this.updatePaddleLook();
  }

  followStuck() {
    for (const b of this.balls) if (b.stuck) {
      b.x = this.px + b.stuckOff;
      b.y = PADDLE_Y - 40 - BALL_R;
      b.img.setPosition(b.x, b.y);
      if (this.powers.has('sticky_ball') && this.phase === 'play' && this.balls.some((o) => o !== b || true)) {
        b.stuckT += 1 / 60;
        if (b.stuckT > 3 && !this.bot) this.launch(b);
      }
      if (this.bot && this.phase === 'play') this.launch(b);
    }
  }

  moveBalls(dt: number) {
    const sp = this.speed();
    const fire = this.powers.has('fire_ball');
    const pw = this.paddleW();
    const paddleRect: Rect = { x: this.px - pw / 2, y: PADDLE_Y - 40, w: pw, h: 30 };
    for (const b of this.balls) {
      if (b.stuck || b.dead) continue;
      // keep the speed on target (it ramps up over time)
      const v0 = normalizeVelocity({ x: b.vx, y: b.vy }, sp);
      const res = stepBall({ x: b.x, y: b.y }, v0, BALL_R, dt, this.rects.map((r, i) => (this.bricks[i].alive ? r : NO_RECT)),
        (i) => !fire || this.bricks[i].kind === 'metal_unbreakable', { l: PLAY_L, r: PLAY_R, t: PLAY_T });
      b.x = res.pos.x; b.y = res.pos.y; b.vx = res.vel.x; b.vy = res.vel.y;
      if (res.wall) { this.wallHit(b, res.wall); }
      for (const i of res.hits) {
        const br = this.bricks[i];
        if (!br.alive) continue;
        b.touched = true;
        this.idleT = 0;
        this.brickHit(br, b.x, b.y, fire, b.vx, b.vy);
      }
      if (res.hits.length) {
        const n = normalizeVelocity({ x: b.vx, y: b.vy }, sp);
        b.vx = n.x; b.vy = n.y;
      }
      // paddle
      if (b.vy > 0 && b.y + BALL_R >= paddleRect.y && b.y - BALL_R < paddleRect.y + paddleRect.h + 10 && b.x > paddleRect.x - BALL_R * 0.7 && b.x < paddleRect.x + pw + BALL_R * 0.7) {
        this.paddleHit(b, pw);
      }
      if (b.y > DEATH_Y) {
        if (this.god) { b.y = PADDLE_Y - 200; b.vy = -Math.abs(b.vy); }
        else this.killBall(b);
      }
      if (b.img.frame.name === 'ball_fire') b.img.rotation = Math.atan2(b.vy, b.vx) + Math.PI * 1.5;
      else b.img.rotation += (b.vx / 1600);
      b.img.setPosition(b.x, b.y);
    }
    const alive = this.balls.filter((b) => !b.dead);
    if (alive.length === 0 && this.phase === 'play') this.loseLife();
    this.balls = alive;
  }

  wallHit(b: Ball, _w: 'l' | 'r' | 't') {
    sfx('hit', { volume: 0.25, rate: 1.5 });
    this.sparks.explode(Math.round(3 * fx.particles) + 1, b.x, b.y);
  }

  paddleHit(b: Ball, pw: number) {
    const sp = this.speed();
    const v = paddleBounce(b.x, this.px, pw, sp);
    b.vx = v.x; b.vy = v.y;
    b.y = PADDLE_Y - 40 - BALL_R;
    this.paddleHits++;
    if (b.touched) this.productive++;
    b.touched = false;
    this.combo = 0;
    if (this.powers.has('sticky_ball')) {
      b.stuck = true; b.stuckOff = Phaser.Math.Clamp(b.x - this.px, -pw / 2, pw / 2); b.stuckT = 0;
    }
    // squash & stretch
    this.tweens.killTweensOf(this.sq);
    this.sq.x = 1.08; this.sq.y = 0.82;
    this.tweens.add({ targets: this.sq, x: 1, y: 1, duration: 260, ease: 'Elastic.out', easeParams: [1.2, 0.5] });
    this.paddleGlow.setAlpha(0.55);
    this.tweens.add({ targets: this.paddleGlow, alpha: 0, duration: 300 });
    this.sparks.explode(Math.round(6 * fx.particles) + 2, b.x, b.y + BALL_R);
    sfx('hit', { volume: 0.7, rate: 0.95 + this.rnd() * 0.1 });
    vibrate(12);
  }

  brickHit(br: Brick, x: number, y: number, fire: boolean, vx: number, vy: number) {
    const res = hitBrick(this.bricks, br, fire);
    this.applyHitResult(res, x, y, vx, vy, fire);
  }

  applyHitResult(res: HitResult, x: number, y: number, vx: number, vy: number, fire: boolean) {
    if (res.metal) {
      sfx('metal', { volume: 0.7, rate: 0.9 + this.rnd() * 0.25 });
      this.sparks.explode(Math.round(10 * fx.particles) + 2, x, y);
      const img = this.brickImg.get(this.bricks.find((b) => b.kind === 'metal_unbreakable' && Math.abs(this.rects[b.id].x + BRICK_W / 2 - x) < BRICK_W && Math.abs(this.rects[b.id].y + BRICK_H / 2 - y) < BRICK_H)?.id ?? -1);
      if (img) this.flashBrick(img);
      return;
    }
    if (res.cracked) {
      const img = this.brickImg.get(res.cracked.id)!;
      img.setFrame(`${this.wid}_hard_cracked`).setDisplaySize(BRICK_ART_W, BRICK_ART_H);
      ((img as any).shadow as Phaser.GameObjects.Image).setFrame(`${this.wid}_hard_cracked`).setDisplaySize(BRICK_ART_W, BRICK_ART_H);
      this.flashBrick(img);
      this.tweens.add({ targets: img, x: img.x + 4, duration: 40, yoyo: true, repeat: 2 });
      this.dust.explode(Math.round(6 * fx.particles) + 1, img.x, img.y);
      this.addScore(BRICK_POINTS.crack, img.x, img.y, false);
      sfx('crack', { volume: 0.8, rate: 0.95 + this.rnd() * 0.15 });
      this.hitStop = Math.max(this.hitStop, 0.04);
    }
    let strong = fire;
    for (const b of res.destroyed) {
      this.combo++;
      const pts = (b.kind === 'hard' ? BRICK_POINTS.hard : b.kind === 'explosive' ? BRICK_POINTS.explosive : BRICK_POINTS.normal) * comboMult(this.combo);
      const r = this.rects[b.id];
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      this.addScore(pts, cx, cy, this.combo >= 4);
      this.shatter(b, cx, cy, vx, vy);
      const drop = rollDrop(this.rnd);
      if (drop) this.spawnCapsule(drop, cx, cy);
      if (b.kind === 'hard') strong = true;
    }
    if (res.explosions.length) {
      strong = true;
      res.explosions.forEach((b, i) => {
        const r = this.rects[b.id];
        this.time.delayedCall(i * 70, () => this.explosion(r.x + r.w / 2, r.y + r.h / 2));
      });
      vibrate(60);
    }
    if (res.destroyed.length) {
      sfx('break', { volume: 0.85, rate: 0.9 + this.rnd() * 0.25 });
      if (strong) this.hitStop = Math.max(this.hitStop, 0.04);
      this.updateHud();
      if (remainingBreakable(this.bricks) === 0) this.win();
    }
  }

  flashBrick(img: Phaser.GameObjects.Image) {
    img.setTintFill(0xffffff);
    this.time.delayedCall(50, () => img.clearTint());
  }

  addScore(pts: number, x: number, y: number, big: boolean) {
    pts = Math.round(pts / 10) * 10;
    this.score += pts;
    if (fx.level === 0 && !big) return;
    const t = txt(this, x, y, `+${fmt(pts)}`, big ? 40 : 30, { color: big ? '#ffd86b' : '#ffffff', stroke: '#2a1a08', strokeW: 5 }).setDepth(60);
    this.tweens.add({ targets: t, y: y - 70, alpha: 0, duration: 800, ease: 'Cubic.out', onComplete: () => t.destroy() });
    // score punch
    this.tweens.add({ targets: this.hudScore, scale: 1.12, duration: 80, yoyo: true });
  }

  /** The brick breaks into 7 pieces cut from its own image; 5-7 of them fly, spin and fall. */
  shatter(b: Brick, cx: number, cy: number, vx: number, vy: number) {
    const img = this.brickImg.get(b.id);
    const key = img ? img.frame.name : `${this.wid}_${b.kind}`;
    if (img) { ((img as any).shadow as Phaser.GameObjects.Image)?.destroy(); img.destroy(); this.brickImg.delete(b.id); }
    const g = this.brickGlow.get(b.id);
    if (g) { this.tweens.killTweensOf(g); g.destroy(); this.brickGlow.delete(b.id); }
    const skip = fx.level === 0 ? 2 : Math.floor(this.rnd() * 3); // 5-7 pieces
    const sp = Math.hypot(vx, vy) || 1;
    FRAG_LAYOUT.forEach(([x0, y0, x1, y1], i) => {
      if (i < skip && i % 2 === 0) return;
      const fimg = this.fragPool.pop() ?? this.add.image(0, 0, ATLAS, `${key}#${i}`);
      fimg.setFrame(`${key}#${i}`).setVisible(true).setAlpha(1).setDepth(24);
      const fw = (x1 - x0) * BRICK_ART_W, fh = (y1 - y0) * BRICK_ART_H;
      fimg.setDisplaySize(fw, fh);
      const px = cx - BRICK_ART_W / 2 + (x0 + x1) / 2 * BRICK_ART_W, py = cy - BRICK_ART_H / 2 + (y0 + y1) / 2 * BRICK_ART_H;
      fimg.setPosition(px, py).setRotation(0);
      const ox = px - cx, oy = py - cy;
      this.frags.push({
        img: fimg,
        vx: ox * 6 + (vx / sp) * 180 + (this.rnd() - 0.5) * 220,
        vy: oy * 6 + (vy / sp) * 120 - 260 - this.rnd() * 260,
        va: (this.rnd() - 0.5) * 14,
        life: 1.3 + this.rnd() * 0.5,
      });
    });
    this.dust.explode(Math.round(9 * fx.particles) + 2, cx, cy);
    this.sparks.explode(Math.round(8 * fx.particles) + 1, cx, cy);
  }

  updateFrags(dt: number) {
    for (const f of this.frags) {
      f.vy += 2300 * dt;
      f.img.x += f.vx * dt; f.img.y += f.vy * dt;
      f.img.rotation += f.va * dt;
      f.life -= dt;
      if (f.life < 0.35) f.img.setAlpha(Math.max(0, f.life / 0.35));
    }
    const keep: Frag[] = [];
    for (const f of this.frags) {
      if (f.life <= 0 || f.img.y > H + 80) { f.img.setVisible(false); this.fragPool.push(f.img); }
      else keep.push(f);
    }
    this.frags = keep;
  }

  explosion(x: number, y: number) {
    sfx('explosion', { volume: 0.9, rate: 0.9 + this.rnd() * 0.2 });
    this.cameras.main.shake(260, 0.009);
    const ring = this.add.image(x, y, 'fx_ring').setTint(0xffd08a).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setDepth(40);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 420, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    const flash = this.add.image(x, y, 'fx_glow').setTint(0xfff0c0).setBlendMode(Phaser.BlendModes.ADD).setScale(6).setAlpha(0.95).setDepth(41);
    this.tweens.add({ targets: flash, alpha: 0, scale: 9, duration: 260, onComplete: () => flash.destroy() });
    const screen = this.add.rectangle(W / 2, H / 2, W, H, 0xffe6b0, 0.22).setBlendMode(Phaser.BlendModes.ADD).setDepth(95);
    this.tweens.add({ targets: screen, alpha: 0, duration: 160, onComplete: () => screen.destroy() });
    this.fire.explode(Math.round(34 * fx.particles) + 6, x, y);
    this.smoke.explode(Math.round(12 * fx.particles) + 2, x, y);
    this.sparks.explode(Math.round(18 * fx.particles) + 3, x, y);
    this.hitStop = Math.max(this.hitStop, 0.04);
  }

  // ---------- power-ups ----------
  spawnCapsule(id: PowerId, x: number, y: number) {
    const fire = id === 'fire_ball';
    const glow = this.add.image(x, y, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(31)
      .setTint(fire ? 0xff7a1a : capsuleColor(id)).setScale(fire ? 1.6 : 1.25).setAlpha(0.75);
    const img = this.add.image(x, y, ATLAS, fire ? 'ball_fire' : `pu_${id}`).setDepth(32);
    if (fire) { img.setOrigin(0.5, 0.6).setScale(96 / 259); if (fx.bloom) img.postFX.addBloom(0xffffff, 1, 1, 1.2, 1.3, 3); }
    else img.setScale(78 / 170);
    this.tweens.add({ targets: glow, scale: glow.scale * 1.25, alpha: 0.4, duration: 420, yoyo: true, repeat: -1 });
    this.capsules.push({ id, img, glow, vy: 240, t: 0 });
  }

  moveCapsules(dt: number) {
    const pw = this.paddleW();
    const keep: Capsule[] = [];
    for (const c of this.capsules) {
      c.t += dt;
      c.img.y += c.vy * dt;
      c.img.x += Math.sin(c.t * 4) * 0.4;
      if (c.id !== 'fire_ball') c.img.setScale((78 / 170) * (1 + Math.sin(c.t * 6) * 0.04));
      c.glow.setPosition(c.img.x, c.img.y);
      const caught = c.img.y > PADDLE_Y - 70 && c.img.y < PADDLE_Y + 40 && Math.abs(c.img.x - this.px) < pw / 2 + 30;
      if (caught) { this.applyPower(c.id, c.img.x, c.img.y); c.img.destroy(); c.glow.destroy(); continue; }
      if (c.img.y > H + 60) { c.img.destroy(); c.glow.destroy(); continue; }
      keep.push(c);
    }
    this.capsules = keep;
  }

  applyPower(id: PowerId, x: number, y: number) {
    const r = this.powers.apply(id, this.lives);
    if (r.lives !== this.lives) { this.lives = r.lives; this.renderHearts(); const h = this.hearts[this.hearts.length - 1]; if (h) this.tweens.add({ targets: h, scale: { from: 0.8, to: 44 / 130 }, duration: 400, ease: 'Back.out' }); }
    if (r.extraBalls) {
      const src = this.balls.find((b) => !b.stuck) ?? this.balls[0];
      if (src) { this.newBall(false, src, -22); this.newBall(false, src, 22); }
    }
    this.updatePaddleLook();
    for (const b of this.balls) this.styleBall(b);
    sfx(id === 'shrink_paddle' ? 'metal' : 'powerup', { volume: 0.9 });
    const neg = id === 'shrink_paddle';
    const t = txt(this, x, y - 40, POWER_LABEL[id], 38, { color: neg ? '#ff8a7a' : '#fff1b0', stroke: '#1b120a', strokeW: 6 }).setDepth(61);
    this.tweens.add({ targets: t, y: y - 150, alpha: 0, duration: 1100, ease: 'Cubic.out', onComplete: () => t.destroy() });
    const ring = this.add.image(this.px, PADDLE_Y, 'fx_ring').setTint(neg ? 0xff5a4a : this.world.accent).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3).setDepth(33);
    this.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
    if (id === 'laser') this.laserCd = 0.3;
  }

  shootLaser() {
    this.laserCd = 0.42;
    const w = this.paddleW() * 1.06;
    for (const dx of [-w * 0.39, w * 0.39]) {
      const img = this.add.image(this.px + dx, PADDLE_Y - 50, 'fx_beam').setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(18, 90).setDepth(33);
      if (fx.bloom) img.postFX.addBloom(0xffffff, 1, 1, 1.3, 1.4, 3);
      this.beams.push({ x: this.px + dx, y: PADDLE_Y - 50, img, dead: false });
      // muzzle flash
      const m = this.add.image(this.px + dx, PADDLE_Y - 46, 'fx_glow').setTint(0xff6a30).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setDepth(33);
      this.tweens.add({ targets: m, alpha: 0, scale: 1.3, duration: 140, onComplete: () => m.destroy() });
    }
    sfx('laser', { volume: 0.55, rate: 0.95 + this.rnd() * 0.1 });
  }

  moveBeams(dt: number) {
    for (const bm of this.beams) {
      const prevY = bm.y;
      bm.y -= 2300 * dt;
      bm.img.setPosition(bm.x, bm.y);
      if (bm.y < PLAY_T) { bm.dead = true; this.sparks.explode(2, bm.x, PLAY_T); continue; }
      // first live brick crossed by the beam in this frame
      let hit: Brick | null = null, hy = -Infinity;
      for (const b of this.bricks) {
        if (!b.alive) continue;
        const r = this.rects[b.id];
        if (bm.x < r.x || bm.x > r.x + r.w) continue;
        if (r.y + r.h >= bm.y - 45 && r.y <= prevY && r.y + r.h > hy) { hit = b; hy = r.y + r.h; }
      }
      if (hit) {
        bm.dead = true;
        this.idleT = 0;
        const res = hitBrick(this.bricks, hit);
        this.applyHitResult(res, bm.x, hy, 0, -1, false);
        this.sparks.explode(Math.round(6 * fx.particles) + 1, bm.x, hy);
      }
    }
    for (const bm of this.beams) if (bm.dead) bm.img.destroy();
    this.beams = this.beams.filter((b) => !b.dead);
  }

  updateTimers() {
    const active = this.powers.active();
    for (const [id, o] of this.timerIcons) if (!active.includes(id)) { o.c.destroy(); this.timerIcons.delete(id); }
    let i = 0;
    for (const id of active) {
      let o = this.timerIcons.get(id);
      if (!o) {
        const c = this.add.container(0, 0).setDepth(101);
        const ring = new Ring(this, 0, 0, 33, id === 'shrink_paddle' ? 0xff5a4a : id === 'fire_ball' ? 0xff8a26 : this.world.accent, 0x111111, 6, '#fff', 1, 0x000000);
        ring.t.setVisible(false);
        const icon = id === 'fire_ball'
          ? this.add.image(0, 2, ATLAS, 'ball_fire').setScale(56 / 259)
          : this.add.image(0, 0, ATLAS, `pu_${id}`).setScale(54 / 170);
        c.add([ring, icon]);
        c.setScale(0);
        this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.out' });
        o = { c, ring };
        this.timerIcons.set(id, o);
      }
      o.c.setPosition(1545 - i * 84, 180);
      o.ring.set(this.powers.left(id) / this.powers.total(id), '');
      i++;
    }
  }

  // ---------- life / win / lose ----------
  killBall(b: Ball) {
    b.dead = true;
    b.trail.stop();
    this.time.delayedCall(500, () => b.trail.destroy());
    b.img.destroy();
  }

  loseLife() {
    this.lives--;
    this.livesLost++;
    this.combo = 0;
    sfx('lose', { volume: 0.8 });
    vibrate(80);
    this.cameras.main.shake(300, 0.008);
    const red = this.add.rectangle(W / 2, H / 2, W, H, 0xff2a1a, 0.22).setDepth(96);
    this.tweens.add({ targets: red, alpha: 0, duration: 450, onComplete: () => red.destroy() });
    // break the last heart
    const h = this.hearts[this.hearts.length - 1];
    if (h) this.tweens.add({ targets: h, scale: 0, angle: 40, alpha: 0, duration: 380, ease: 'Back.in', onComplete: () => this.renderHearts() });
    this.powers.clear();
    for (const c of this.capsules) { c.img.destroy(); c.glow.destroy(); }
    this.capsules = [];
    this.updatePaddleLook();
    if (this.lives <= 0) {
      this.phase = 'lost';
      this.hidePlayfield(500);
      this.time.delayedCall(900, () => {
        this.scene.launch('GameOver', { level: this.levelIdx, score: this.score, left: remainingBreakable(this.bricks), progress: this.hudRing.value });
        this.scene.pause();
        (window as any).__skResult = { win: false, level: this.levelIdx, score: this.score, time: this.elapsed };
      });
      return;
    }
    this.time.delayedCall(450, () => { if (this.phase === 'play') this.newBall(true); });
  }

  win() {
    if (this.phase !== 'play') return;
    this.phase = 'won';
    for (const b of this.balls) { b.trail.stop(); }
    this.hidePlayfield(250);
    for (const bm of this.beams) bm.img.destroy();
    this.beams = [];
    // slow-motion moment on the last brick
    this.tweens.timeScale = 0.35;
    this.time.timeScale = 0.35;
    this.cameras.main.zoomTo(1.04, 300);
    sfx('win', { volume: 0.9 });
    const st = this.stats();
    const bonus = timeBonus(st);
    const result = {
      level: this.levelIdx, score: this.score + bonus, base: this.score, bonus, stars: starsFor(st), accuracy: accuracy(st),
      time: this.elapsed, livesLost: this.livesLost,
    };
    (window as any).__skResult = { win: true, ...result };
    this.time.delayedCall(260, () => {
      this.tweens.timeScale = 1; this.time.timeScale = 1;
      this.cameras.main.zoomTo(1, 300);
      this.time.delayedCall(500, () => {
        this.scene.launch('Complete', result);
        this.scene.pause();
      });
    });
  }

  /** Before an overlay: fade the HUD, paddle, balls and power timers (the mockups show only the world). */
  hidePlayfield(ms: number) {
    this.tweens.add({
      targets: [this.hud, this.paddle, this.paddleGlow, (this as any).pShadow, ...this.balls.map((b) => b.img), ...[...this.timerIcons.values()].map((t) => t.c), ...this.capsules.flatMap((c) => [c.img, c.glow])],
      alpha: 0, duration: ms,
    });
    for (const b of this.balls) b.trail.stop();
  }

  // ---------- bot (tests + ?bot) ----------
  botThink() {
    const pw = this.paddleW();
    // the most urgent descending ball
    let best: Ball | null = null, bt = Infinity;
    for (const b of this.balls) {
      if (b.stuck || b.vy <= 0) continue;
      const t = (PADDLE_Y - 40 - BALL_R - b.y) / b.vy;
      if (t < bt) { bt = t; best = b; }
    }
    let target = this.px;
    if (best) {
      // predict the landing x with wall reflections
      let x = best.x + best.vx * Math.max(0, bt);
      const L = PLAY_L + BALL_R, R = PLAY_R - BALL_R, span = R - L;
      let m = (x - L) % (2 * span);
      if (m < 0) m += 2 * span;
      x = m <= span ? L + m : R - (m - span);
      // aim: pick a live brick and choose the paddle offset that sends the ball toward it
      const alive = this.bricks.filter((b) => b.alive && b.kind !== 'metal_unbreakable');
      let off = 0;
      if (alive.length) {
        if ((this as any).botHit !== this.paddleHits) {
          // new plan once per paddle touch: aim at a brick, or try a random angle when nothing broke for a while
          (this as any).botHit = this.paddleHits;
          if (this.idleT > 4 || this.rnd() < 0.25) (this as any).botOff = (this.rnd() * 2 - 1) * 0.85;
          else {
            const tgt = alive[Math.floor(this.rnd() * alive.length)];
            const r = this.rects[tgt.id];
            const ang = Math.atan2(r.x + r.w / 2 - x, PADDLE_Y - (r.y + r.h));
            (this as any).botOff = Phaser.Math.Clamp(ang / ((MAX_BOUNCE_DEG * Math.PI) / 180), -0.75, 0.75);
          }
        }
        off = (this as any).botOff ?? 0;
      }
      target = x - off * pw / 2;
    } else {
      // no ball coming: catch a useful capsule
      const cap = this.capsules.filter((c) => c.id !== 'shrink_paddle').sort((a, b) => b.img.y - a.img.y)[0];
      if (cap) target = cap.img.x;
    }
    (this as any).botTarget = target;
  }

  exposeDebug() {
    (window as any).__sk = {
      scene: 'Game',
      state: () => ({
        phase: this.phase, level: this.levelIdx + 1, world: this.wid, lives: this.lives, score: this.score, time: Math.round(this.elapsed),
        left: remainingBreakable(this.bricks), balls: this.balls.length, powers: this.powers.active(), quality: fx.level,
      }),
      power: (id: PowerId) => this.applyPower(id, this.px, PADDLE_Y - 100),
      drop: (id: PowerId) => this.spawnCapsule(id, this.px + 120, 420),
      bot: (on: boolean) => { this.bot = on; },
      god: (on: boolean) => { this.god = on; },
      launch: () => this.fireAction(),
      clearAllBut: (n: number) => {
        const alive = this.bricks.filter((b) => b.alive && b.kind !== 'metal_unbreakable');
        for (const b of alive.slice(n)) { const r = hitBrick(this.bricks, b, true); void r; this.shatter(b, this.rects[b.id].x + BRICK_W / 2, this.rects[b.id].y + BRICK_H / 2, 0, -1); }
        this.updateHud();
      },
      explode: () => { const b = this.bricks.find((x) => x.alive && x.kind === 'explosive'); if (b) this.brickHit(b, this.rects[b.id].x, this.rects[b.id].y, false, 0, -1); },
      pause: () => this.pause(),
      loseAll: () => { this.lives = 1; for (const b of this.balls) this.killBall(b); },
    };
  }
}

const NO_RECT: Rect = { x: -9999, y: -9999, w: 0, h: 0 };

function capsuleColor(id: PowerId) {
  switch (id) {
    case 'extra_life': case 'wide_paddle': return 0x4cff7a;
    case 'laser': case 'shrink_paddle': return 0xff4a3a;
    case 'multi_ball': return 0xffc23a;
    case 'slow_ball': return 0x4ac2ff;
    case 'sticky_ball': return 0xb46aff;
    default: return 0xffffff;
  }
}
void FONT;
