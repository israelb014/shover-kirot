// UI building blocks. Every frame, button and icon is the original art from assets/ui (nine-sliced so it
// can stretch without distorting its corners). Code only adds text, glow, shadows and animation.
import Phaser from 'phaser';
import { sfx } from '../core/audio';
import { input } from '../core/input';

export const FONT = 'Rubik, Arial, sans-serif';
export const ATLAS = 'atlas0';

const SLICE: Record<string, [number, number, number, number]> = {
  button_small: [38, 38, 34, 34],
  button_large: [48, 48, 44, 44],
  card_frame: [84, 84, 80, 80],
};

/** Nine-sliced art. Sizes smaller than the borders are drawn at a larger size and scaled down. */
export function slice(scene: Phaser.Scene, x: number, y: number, frame: keyof typeof SLICE | string, w: number, h: number, tint = 0xffffff, scale = 1) {
  const [l, r, t, b] = SLICE[frame];
  const ns = scene.add.nineslice(x, y, ATLAS, frame, w / scale, h / scale, l, r, t, b);
  ns.setScale(scale);
  if (tint !== 0xffffff) ns.setTint(tint);
  return ns;
}

export interface TextOpts { color?: string; stroke?: string; strokeW?: number; weight?: 700 | 900; shadow?: boolean; align?: 'center' | 'left' | 'right'; wrap?: number }
export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size: number, o: TextOpts = {}) {
  const t = scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: `${size}px`, fontStyle: String(o.weight ?? 900), color: o.color ?? '#ffffff',
    stroke: o.stroke ?? '#000000', strokeThickness: o.stroke ? (o.strokeW ?? Math.max(2, size / 9)) : 0,
    align: o.align ?? 'center', rtl: /[\u0590-\u05FF]/.test(s), wordWrap: o.wrap ? { width: o.wrap } : undefined,
    padding: { x: 4, y: 6 },
  });
  t.setOrigin(0.5);
  if (o.shadow !== false) t.setShadow(0, Math.max(2, size / 14), 'rgba(0,0,0,0.55)', Math.max(4, size / 6), !!o.stroke, true);
  return t;
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export interface ButtonOpts {
  label: string;
  size?: 'large' | 'small';
  w?: number;
  h?: number;
  tint?: number;
  icon?: string; // atlas frame
  iconScale?: number;
  font?: number;
  color?: string;
  stroke?: string;
  onClick: () => void;
  glow?: number; // gold glow behind primary buttons
  arrow?: boolean;
}

export class Button extends Phaser.GameObjects.Container {
  bg: Phaser.GameObjects.NineSlice;
  label: Phaser.GameObjects.Text;
  icon?: Phaser.GameObjects.Image;
  focused = false;
  enabled = true;
  private halo?: Phaser.GameObjects.Image;
  onClick: () => void;
  bw: number; bh: number;

  constructor(scene: Phaser.Scene, x: number, y: number, o: ButtonOpts) {
    super(scene, x, y);
    const large = o.size === 'large';
    this.bw = o.w ?? (large ? 520 : 300);
    this.bh = o.h ?? (large ? 120 : 84);
    this.onClick = o.onClick;
    if (o.glow !== undefined) {
      this.halo = scene.add.image(0, 0, 'fx_glow').setTint(o.glow).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
      this.halo.setDisplaySize(this.bw * 1.35, this.bh * 2.1);
      this.add(this.halo);
      scene.tweens.add({ targets: this.halo, alpha: 0.6, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const sc = this.bh < 70 ? this.bh / 70 : 1;
    this.bg = slice(scene, 0, 0, large ? 'button_large' : 'button_small', this.bw, this.bh, o.tint ?? 0xffffff, sc);
    this.add(this.bg);
    const fs = o.font ?? (large ? 50 : 34);
    const color = o.color ?? (large ? '#3b2208' : '#2e261e');
    const stroke = o.stroke ?? (large ? '#ffe7b0' : '#e9dccb');
    this.label = txt(scene, 0, -2, o.label, fs, { color, stroke, strokeW: 2, shadow: false });
    this.add(this.label);
    if (o.icon) {
      this.icon = scene.add.image(0, 0, ATLAS, o.icon);
      const s = (o.iconScale ?? 1) * (fs * 1.25) / Math.max(this.icon.width, this.icon.height);
      this.icon.setScale(s);
      this.add(this.icon);
      // RTL: text first (right), icon to its left
      const gap = 14;
      const tw = this.label.width - 8, iw = this.icon.displayWidth;
      const total = tw + gap + iw;
      this.label.x = total / 2 - tw / 2;
      this.icon.x = -total / 2 + iw / 2;
      if (!o.label) this.icon.x = 0;
    }
    if (o.arrow) {
      const a = txt(scene, 0, -2, '▶', fs * 0.62, { color, shadow: false });
      const tw = this.label.width - 8;
      this.label.x += 22; a.x = this.label.x - tw / 2 - 34;
      this.add(a);
    }
    this.setSize(this.bw, this.bh);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => this.setFocus(true));
    this.on('pointerout', () => { if (input.lastDevice === 'mouse') this.setFocus(false); this.setScale(1); });
    this.on('pointerdown', () => { if (this.enabled) this.scene.tweens.add({ targets: this, scale: 0.94, duration: 70 }); });
    this.on('pointerup', () => this.press());
    scene.add.existing(this);
  }

  press() {
    if (!this.enabled) return;
    sfx('click');
    this.scene.tweens.add({ targets: this, scale: { from: 0.94, to: this.focused ? 1.05 : 1 }, duration: 160, ease: 'Back.out' });
    this.onClick();
  }

  setFocus(on: boolean) {
    if (this.focused === on) return;
    this.focused = on;
    this.scene.tweens.add({ targets: this, scale: on ? 1.05 : 1, duration: 140, ease: 'Sine.out' });
    this.bg.setAlpha(1);
    if (on) { (this.bg as any).tint = this.brighten(); } else (this.bg as any).tint = (this as any)._tint ?? 0xffffff;
  }
  private brighten() {
    const t = (this.bg as any).tint ?? 0xffffff;
    (this as any)._tint ??= t;
    const c = Phaser.Display.Color.IntegerToColor((this as any)._tint);
    return Phaser.Display.Color.GetColor(Math.min(255, c.red + 28), Math.min(255, c.green + 28), Math.min(255, c.blue + 22));
  }
  setEnabled(on: boolean) { this.enabled = on; this.setAlpha(on ? 1 : 0.5); return this; }
}

/** Keyboard / gamepad / TV-remote focus between buttons (arrows move, OK presses). */
export class FocusGroup {
  idx = 0;
  constructor(private scene: Phaser.Scene, public items: Button[], private onBack?: () => void, private grid = false) {}
  update() {
    if (!this.items.length) return;
    const moveKeys: [string, number][] = [['up', -1], ['down', 1], ['right', -1], ['left', 1]];
    for (const [a, d] of moveKeys) {
      if (input.justDown(a as any)) {
        const cur = this.items.findIndex((b) => b.focused);
        let next = cur < 0 ? 0 : this.nearest(cur, a as any) ?? (cur + d + this.items.length) % this.items.length;
        this.items.forEach((b, i) => b.setFocus(i === next));
        this.idx = next;
        sfx('click', { volume: 0.4, rate: 1.4 });
      }
    }
    if (input.justDown('ok')) {
      const b = this.items.find((x) => x.focused);
      if (b) { input.consume('ok'); input.consume('fire'); b.press(); }
    }
    if (input.justDown('back') && this.onBack) { input.consume('back'); input.consume('pause'); this.onBack(); }
  }
  // spatial navigation: closest button in the pressed direction
  private nearest(cur: number, dir: 'up' | 'down' | 'left' | 'right'): number | null {
    const a = this.items[cur].getWorldTransformMatrix();
    let best: number | null = null, bd = Infinity;
    this.items.forEach((b, i) => {
      if (i === cur || !b.visible) return;
      const m = b.getWorldTransformMatrix();
      const dx = m.tx - a.tx, dy = m.ty - a.ty;
      const ok = dir === 'up' ? dy < -10 : dir === 'down' ? dy > 10 : dir === 'left' ? dx < -10 : dx > 10;
      if (!ok) return;
      const d = (dir === 'up' || dir === 'down') ? Math.abs(dy) + Math.abs(dx) * 2 : Math.abs(dx) + Math.abs(dy) * 2;
      if (d < bd) { bd = d; best = i; }
    });
    void this.grid;
    return best;
  }
}

/** Progress ring (code-drawn gauge, like the mockups) with a percentage or custom label inside. */
export class Ring extends Phaser.GameObjects.Container {
  g: Phaser.GameObjects.Graphics;
  t: Phaser.GameObjects.Text;
  sub?: Phaser.GameObjects.Text;
  value = 0;
  constructor(scene: Phaser.Scene, x: number, y: number, public r: number, public color: number, public track: number, public thick = 10, textColor = '#ffffff', fontSize?: number, public disc: number | null = 0x000000) {
    super(scene, x, y);
    this.g = scene.add.graphics();
    this.t = txt(scene, 0, 0, '0%', fontSize ?? r * 0.62, { color: textColor, shadow: false });
    this.add([this.g, this.t]);
    scene.add.existing(this);
    this.draw();
  }
  set(v: number, label?: string) {
    this.value = Math.max(0, Math.min(1, v));
    this.t.setText(label ?? `${Math.round(this.value * 100)}%`);
    this.draw();
  }
  draw() {
    const g = this.g;
    g.clear();
    if (this.disc !== null) { g.fillStyle(this.disc, 0.55); g.fillCircle(0, 0, this.r + this.thick * 0.6); }
    g.lineStyle(this.thick, this.track, 0.9);
    g.beginPath(); g.arc(0, 0, this.r, 0, Math.PI * 2); g.strokePath();
    if (this.value > 0) {
      g.lineStyle(this.thick, this.color, 1);
      g.beginPath(); g.arc(0, 0, this.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.value); g.strokePath();
      // bright tip
      const a = -Math.PI / 2 + Math.PI * 2 * this.value;
      g.fillStyle(0xffffff, 0.8); g.fillCircle(Math.cos(a) * this.r, Math.sin(a) * this.r, this.thick * 0.42);
    }
  }
}

/** Row of star icons (full / empty art). */
export function stars(scene: Phaser.Scene, x: number, y: number, n: number, size: number, gap = 0.1, total = 3) {
  const c = scene.add.container(x, y);
  for (let i = 0; i < total; i++) {
    const s = scene.add.image(0, 0, ATLAS, i < n ? 'icon_star_full' : 'icon_star_empty');
    s.setScale(size / s.width);
    // RTL order does not matter for stars; centre them
    s.x = (i - (total - 1) / 2) * size * (1 + gap);
    c.add(s);
  }
  return c;
}

/** Fade out then start another scene. */
export function goto(scene: Phaser.Scene, key: string, data?: object, ms = 280) {
  if ((scene as any)._leaving) return;
  (scene as any)._leaving = true;
  input.clearAll();
  scene.cameras.main.fadeOut(ms, 8, 6, 4);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}
