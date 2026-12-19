// Pause, level complete and game over. They run on top of the paused Game scene.
import Phaser from 'phaser';
import { W, H, WORLDS, WORLD_IDS, levelLabel, TOTAL_LEVELS } from '../core/consts';
import { Button, FocusGroup, txt, fmt, slice, Ring, stars, ATLAS, goto } from '../ui/kit';
import { recordWin, save } from '../core/save';
import { sfx } from '../core/audio';
import { fx } from '../fx/quality';
import { input } from '../core/input';

function dim(scene: Phaser.Scene, a = 0.55) {
  const r = scene.add.rectangle(W / 2, H / 2, W, H, 0x0b0806, a).setInteractive();
  r.setAlpha(0);
  scene.tweens.add({ targets: r, alpha: 1, duration: 220 });
  return r;
}
function popIn(scene: Phaser.Scene, c: Phaser.GameObjects.Container, from = 0.85) {
  c.setScale(from).setAlpha(0);
  scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 340, ease: 'Back.out' });
}
/** Leave the overlay and the game below it. */
function leave(scene: Phaser.Scene, key: string, data?: object) {
  input.clearAll();
  const game = scene.scene.get('Game');
  scene.cameras.main.fadeOut(260, 8, 6, 4);
  if (scene.scene.isActive('Game') || scene.scene.isPaused('Game')) game.cameras?.main?.fadeOut(260, 8, 6, 4);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    scene.scene.stop('Game');
    scene.scene.start(key, data);
  });
}

const DARK_BTN = 0x6b645b;
const LIGHT_TXT = '#f4ece0';
const DARK_STROKE = '#1d1813';

export class PauseScene extends Phaser.Scene {
  focus!: FocusGroup;
  constructor() { super('Pause'); }
  create(d: { level: number; score: number; progress: number; stars: number }) {
    dim(this, 0.5);
    const c = this.add.container(W / 2, H / 2);
    const resume = () => { sfx('click'); this.scene.stop(); this.scene.resume('Game'); };
    // little progress ring at the top like the mockup
    const ring = new Ring(this, W / 2, 48, 30, 0xf2b33c, 0x3a3326, 6, '#ffffff', 18);
    ring.set(d.progress);
    c.add(slice(this, 0, 20, 'card_frame', 660, 960));
    const title = txt(this, 34, -352, 'המשחק מושהה', 52, { color: '#f6ead2', stroke: '#1d1813', strokeW: 4 });
    const icon = this.add.image(0, -352, ATLAS, 'icon_pause').setScale(56 / 97);
    icon.x = title.x - title.width / 2 - 24;
    const line = this.add.rectangle(0, -295, 440, 2, 0xc8a46a, 0.6);
    const wd = Math.floor(d.level / 10);
    const sub = txt(this, 0, -222, `עולם ${wd + 1} • שלב ${levelLabel(d.level)}`, 34, { color: '#d9cdb8', weight: 700 });
    const sc = txt(this, 0, -162, `ניקוד: ${fmt(d.score)}`, 46, { color: '#ffffff' });
    const st = stars(this, 0, -88, d.stars, 62, 0.12);
    c.add([icon, title, line, sub, sc, st]);
    const mk = (y: number, label: string, iconName: string | undefined, fn: () => void, primary = false) => {
      const b = new Button(this, 0, y, primary
        ? { label, size: 'large', w: 470, h: 96, font: 40, arrow: true, onClick: fn, glow: 0xffb94a }
        : { label, w: 470, h: 84, font: 34, icon: iconName, iconScale: 0.85, tint: DARK_BTN, color: LIGHT_TXT, stroke: DARK_STROKE, onClick: fn });
      c.add(b);
      return b;
    };
    const b1 = mk(30, 'המשך משחק', undefined, resume, true);
    const b2 = mk(124, 'התחל מחדש', 'icon_retry', () => leave(this, 'Game', { level: d.level }));
    const b3 = mk(212, 'הגדרות', 'icon_settings', () => { this.scene.launch('Settings', { overlay: true }); this.scene.pause(); });
    const b4 = mk(300, 'בחירת שלב', 'icon_star_empty', () => leave(this, 'WorldSelect'));
    const b5 = mk(388, 'תפריט ראשי', 'icon_home', () => leave(this, 'Menu'));
    popIn(this, c);
    this.focus = new FocusGroup(this, [b1, b2, b3, b4, b5], resume);
    if (input.lastDevice === 'key' || input.lastDevice === 'pad') b1.setFocus(true);
    this.events.on(Phaser.Scenes.Events.RESUME, () => input.clearAll());
    (window as any).__sk = { ...(window as any).__sk, overlay: 'Pause' };
  }
  update() {
    if (input.justDown('pause')) { input.consume('pause'); input.consume('back'); this.scene.stop(); this.scene.resume('Game'); return; }
    this.focus.update();
  }
}

export class CompleteScene extends Phaser.Scene {
  focus!: FocusGroup;
  constructor() { super('Complete'); }
  create(d: { level: number; score: number; base: number; bonus: number; stars: number; accuracy: number; time: number; preview?: boolean }) {
    if (d.preview) d = { level: 0, score: 28450, base: 25250, bonus: 3200, stars: 3, accuracy: 0.92, time: 40 };
    else recordWin(d.level, d.stars, d.score);
    const world = WORLDS[WORLD_IDS[Math.floor(d.level / 10)]];
    dim(this, 0.42);
    // god rays behind the stars
    const rays = this.add.image(W / 2, 330, 'fx_glow').setTint(0xffd27a).setBlendMode(Phaser.BlendModes.ADD).setScale(12, 7).setAlpha(0);
    this.tweens.add({ targets: rays, alpha: 0.45, duration: 600 });
    const title = txt(this, W / 2, 140, 'השלב הושלם!', 88, { color: '#ffd45e', stroke: '#5a2f06', strokeW: 8 });
    title.setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 520, ease: 'Back.out' });

    const c = this.add.container(W / 2, 668);
    c.add(slice(this, 0, 0, 'card_frame', 900, 640, 0xfff2dc));
    // score box (stone button art, darkened)
    c.add(slice(this, 0, -122, 'button_small', 760, 330, 0x4a423a, 1).setAlpha(0.92));
    c.add(txt(this, 0, -232, 'ניקוד כולל', 34, { color: '#e9dfcd', weight: 700, shadow: false }));
    const total = txt(this, 0, -168, '0', 82, { color: '#ffd45e', stroke: '#4a2a06', strokeW: 5 });
    c.add(total);
    c.add(this.add.rectangle(0, -112, 640, 2, 0xc8a46a, 0.45));
    // stats row (RTL: bricks right, accuracy middle, time bonus left)
    const colX = [230, 0, -230];
    c.add(txt(this, colX[0], -72, 'לבנים שנשברו', 28, { color: '#e9dfcd', weight: 700, shadow: false }));
    c.add(txt(this, colX[0], -20, '100%', 46, { color: '#ffffff' }));
    c.add(txt(this, colX[1], -72, 'דיוק', 28, { color: '#e9dfcd', weight: 700, shadow: false }));
    const acc = new Ring(this, colX[1] + 58, -20, 22, 0xf2b33c, 0x2b261f, 7, '#fff', 1, null);
    acc.t.setVisible(false);
    acc.set(d.accuracy);
    c.add(acc);
    c.add(txt(this, colX[1] - 22, -20, `${Math.round(d.accuracy * 100)}%`, 46, { color: '#ffffff' }));
    c.add(txt(this, colX[2], -72, 'בונוס זמן', 28, { color: '#e9dfcd', weight: 700, shadow: false }));
    c.add(txt(this, colX[2], -20, `+${fmt(d.bonus)}`, 46, { color: '#ffffff' }));
    c.add(this.add.rectangle(115, -46, 2, 80, 0xc8a46a, 0.35));
    c.add(this.add.rectangle(-115, -46, 2, 80, 0xc8a46a, 0.35));
    const best = save.best[d.level];
    if (!d.preview && best === d.score && d.score > 0) c.add(txt(this, 0, 82, 'שיא חדש!', 32, { color: '#ffe48a', stroke: '#4a2a06', strokeW: 4 }));
    else c.add(txt(this, 0, 82, `שיא: ${fmt(best)}`, 28, { color: '#ece0c8', weight: 700 }));

    const last = d.level >= TOTAL_LEVELS - 1;
    const next = new Button(this, 205, 210, { label: last ? 'סיום' : 'המשך', size: 'large', w: 330, h: 108, font: 48, arrow: true, glow: 0xffc24a,
      onClick: () => leave(this, last ? 'WorldSelect' : 'Game', last ? undefined : { level: d.level + 1 }) });
    const menu = new Button(this, -60, 210, { label: 'תפריט', w: 180, h: 112, font: 26, tint: 0xfff1dc, onClick: () => leave(this, 'Menu') });
    const again = new Button(this, -275, 210, { label: 'התחל מחדש', w: 226, h: 112, font: 24, tint: 0xfff1dc, onClick: () => leave(this, 'Game', { level: d.level }) });
    // icons above the labels, like the mockup
    for (const [b, ic] of [[menu, 'icon_home'], [again, 'icon_retry']] as [Button, string][]) {
      b.label.y = 18; b.label.setFontSize(25);
      const im = this.add.image(0, -20, ATLAS, ic).setScale(38 / 110).setTint(0x4a3a28);
      b.add(im);
    }
    c.add([next, menu, again]);
    popIn(this, c, 0.7);

    // stars: one by one, with sparkles
    const ys = [330, 300, 330], xs = [-185, 0, 185], sz = [150, 186, 150];
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const s = this.add.image(W / 2 + xs[i], ys[i], ATLAS, on ? 'icon_star_full' : 'icon_star_empty').setScale(0).setAngle(-30);
      if (on && fx.bloom) s.postFX.addBloom(0xffffff, 1, 1, 1, 1.1, 3);
      this.time.delayedCall(450 + i * 330, () => {
        this.tweens.add({ targets: s, scale: sz[i] / 138, angle: 0, duration: 420, ease: 'Back.out' });
        if (on) {
          sfx('powerup', { volume: 0.7, rate: 1 + i * 0.12 });
          const burst = this.add.particles(s.x, s.y, 'fx_dot', {
            speed: { min: 150, max: 520 }, lifespan: 700, scale: { start: 0.9, end: 0 }, tint: [0xfff2b0, 0xffd45e, 0xffffff],
            blendMode: Phaser.BlendModes.ADD, emitting: false,
          });
          burst.explode(Math.round(28 * fx.particles) + 4);
          const ring = this.add.image(s.x, s.y, 'fx_ring').setTint(0xffd45e).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
          this.tweens.add({ targets: ring, scale: 1.6, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
          // keep twinkling
          this.tweens.add({ targets: s, scale: (sz[i] / 138) * 1.06, duration: 900, yoyo: true, repeat: -1, delay: 500, ease: 'Sine.inOut' });
          const tw = this.add.particles(s.x, s.y, 'fx_dot', {
            x: { min: -sz[i] / 2, max: sz[i] / 2 }, y: { min: -sz[i] / 2, max: sz[i] / 2 }, lifespan: 600, scale: { start: 0, end: 0.5, ease: 'Sine.inOut' } as any,
            alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, frequency: 260 / fx.particles, tint: 0xfff6c8,
          });
          void tw;
        }
      });
    }
    // score count-up
    const counter = { v: 0 };
    this.tweens.add({ targets: counter, v: d.score, duration: 1300, delay: 500, ease: 'Cubic.out', onUpdate: () => total.setText(fmt(counter.v)) });
    // confetti
    const conf = this.add.particles(0, -20, 'fx_square', {
      x: { min: 0, max: W }, lifespan: 4200, speedY: { min: 220, max: 480 }, speedX: { min: -120, max: 120 }, gravityY: 60,
      rotate: { start: 0, end: 720 }, scaleX: { min: 0.6, max: 1.4 }, scaleY: { min: 0.6, max: 1.2 },
      tint: [0xffd45e, 0xff8a3a, 0x7ad0ff, 0x8aff9a, 0xff6a8a, 0xffffff, world.accent], frequency: 30 / fx.particles, quantity: 2,
    } as any);
    this.time.delayedCall(2600, () => conf.stop());
    this.focus = new FocusGroup(this, [next, menu, again]);
    if (input.lastDevice === 'key' || input.lastDevice === 'pad') next.setFocus(true);
    (window as any).__sk = { ...(window as any).__sk, overlay: 'Complete' };
  }
  update() { this.focus.update(); }
}

export class GameOverScene extends Phaser.Scene {
  focus!: FocusGroup;
  constructor() { super('GameOver'); }
  create(d: { level: number; score: number; left: number; progress: number; preview?: boolean }) {
    if (d.preview) d = { level: 13, score: 11230, left: 14, progress: 0.72 };
    dim(this, 0.6);
    const c = this.add.container(W / 2, H / 2 + 10);
    c.add(slice(this, 0, 20, 'card_frame', 720, 960, 0xb9b4ae));
    const title = txt(this, 0, -360, 'המשחק נגמר', 66, { color: '#ff5a3c', stroke: '#2a0a04', strokeW: 6 });
    if (fx.bloom) title.postFX.addGlow(0xff3a1a, 4, 0, false, 0.1, 10);
    c.add(title);
    c.add(this.add.rectangle(0, -300, 520, 3, 0xff6a3a, 0.5));
    // broken heart: the heart art cut in two halves that split apart
    const heart = this.textures.getFrame(ATLAS, 'icon_heart');
    const tex = this.textures.get(ATLAS);
    if (!tex.has('heart_l')) {
      tex.add('heart_l', heart.sourceIndex, heart.cutX, heart.cutY, Math.floor(heart.width / 2), heart.height);
      tex.add('heart_r', heart.sourceIndex, heart.cutX + Math.floor(heart.width / 2), heart.cutY, Math.ceil(heart.width / 2), heart.height);
    }
    const hl = this.add.image(-1, -205, ATLAS, 'heart_l').setOrigin(1, 0.5).setScale(1.05);
    const hr = this.add.image(1, -205, ATLAS, 'heart_r').setOrigin(0, 0.5).setScale(1.05);
    const hg = this.add.image(0, -205, 'fx_glow').setTint(0xff2a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.5);
    c.add([hg, hl, hr]);
    this.tweens.add({ targets: hl, x: -16, angle: -14, duration: 600, delay: 450, ease: 'Back.out' });
    this.tweens.add({ targets: hr, x: 16, angle: 14, duration: 600, delay: 450, ease: 'Back.out', onStart: () => sfx('crack') });
    c.add(txt(this, 0, -92, 'הלבנים ניצחו הפעם!', 42, { color: '#f4ece0' }));
    c.add(slice(this, 0, 32, 'button_small', 600, 170, 0x3a3632).setAlpha(0.95));
    // RTL columns: progress | bricks left | score | level
    const cols = [215, 72, -72, -215].map((x) => x * 1.0);
    const lab = (x: number, s: string) => c.add(txt(this, x, -12, s, 24, { color: '#cfc6b8', weight: 700, shadow: false }));
    lab(cols[0], 'התקדמות'); lab(cols[1] - 10, 'לבנים שנותרו'); lab(cols[2] - 20, 'ניקוד שהושג'); lab(cols[3], 'שלב');
    const pr = new Ring(this, cols[0], 50, 28, 0xf2b33c, 0x23201c, 7, '#ffffff', 20, null);
    pr.set(d.progress);
    c.add(pr);
    c.add(txt(this, cols[1] - 10, 48, String(d.left), 46, { color: '#ffffff' }));
    c.add(txt(this, cols[2] - 20, 48, fmt(d.score), 46, { color: '#ffffff' }));
    c.add(txt(this, cols[3], 48, String(d.level + 1), 46, { color: '#ffffff' }));
    const retry = new Button(this, 0, 175, { label: 'נסה שוב', size: 'large', w: 440, h: 100, font: 42, icon: 'icon_retry', iconScale: 0.85, tint: 0xff9c84, color: '#3a0e04', stroke: '#ffd9c8', glow: 0xff5a3a, onClick: () => leave(this, 'Game', { level: d.level }) });
    const menu = new Button(this, 0, 272, { label: 'תפריט ראשי', w: 420, h: 80, font: 34, icon: 'icon_home', iconScale: 0.85, onClick: () => leave(this, 'Menu') });
    const sel = new Button(this, 0, 360, { label: 'בחירת שלב', w: 420, h: 80, font: 34, icon: 'icon_star_empty', iconScale: 0.85, onClick: () => leave(this, 'WorldSelect') });
    c.add([retry, menu, sel]);
    popIn(this, c);
    // embers
    this.add.particles(0, 0, 'fx_dot', {
      x: { min: W / 2 - 360, max: W / 2 + 360 }, y: H, lifespan: 3000, speedY: { min: -180, max: -60 }, speedX: { min: -30, max: 30 },
      scale: { min: 0.08, max: 0.2 }, tint: [0xff6a2a, 0xffa04a], blendMode: Phaser.BlendModes.ADD, frequency: 120 / fx.particles, alpha: { start: 1, end: 0 },
    });
    this.focus = new FocusGroup(this, [retry, menu, sel]);
    if (input.lastDevice === 'key' || input.lastDevice === 'pad') retry.setFocus(true);
    (window as any).__sk = { ...(window as any).__sk, overlay: 'GameOver' };
  }
  update() { this.focus.update(); }
}

export { goto };
