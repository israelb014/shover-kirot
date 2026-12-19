import Phaser from 'phaser';
import { W, H, WORLDS, WORLD_IDS, levelLabel } from '../core/consts';
import { backdrop, ambient } from '../fx/backdrop';
import { Button, FocusGroup, txt, goto, ATLAS } from '../ui/kit';
import { nextLevel } from '../core/save';
import { music, sfx } from '../core/audio';
import { VERSION } from '../core/platform';
import { fx } from '../fx/quality';
import { input } from '../core/input';

export class MenuScene extends Phaser.Scene {
  focus!: FocusGroup;
  constructor() { super('Menu'); }

  create() {
    (this as any)._leaving = false;
    this.cameras.main.fadeIn(400, 8, 6, 4);
    backdrop(this, 'desert', { darken: 0.55 });
    ambient(this, 'desert');
    music(this, 'menu');

    // falling stone chips, cut from the desert brick art
    const chips = this.add.particles(0, 0, ATLAS, {
      frame: ['desert_normal_1#0', 'desert_normal_4#5', 'desert_hard#2', 'desert_normal_2#3', 'desert_normal_1#6'],
      x: { min: 200, max: W - 200 }, y: -60, lifespan: 7000, speedY: { min: 120, max: 260 }, speedX: { min: -60, max: 60 },
      rotate: { start: 0, end: 360 }, scale: { min: 0.12, max: 0.3 }, alpha: { start: 0.95, end: 0.6 }, frequency: 650 / fx.particles,
    }).setDepth(5);
    void chips;

    // logo: drops in, lands with a dust burst and keeps a gentle breathing motion
    const logo = this.add.image(W / 2, -320, 'logo').setDepth(20);
    const ls = 760 / logo.width;
    logo.setScale(ls * 1.25).setAngle(-6);
    const shadow = this.add.image(W / 2, 360, 'fx_glow').setTint(0xffc27a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(9, 6).setDepth(19);
    this.tweens.add({
      targets: logo, y: 345, scale: ls, angle: 0, duration: 820, ease: 'Bounce.out', delay: 150,
      onComplete: () => {
        this.cameras.main.shake(260, 0.006);
        sfx('break', { volume: 0.7, rate: 0.8 });
        const dust = this.add.particles(W / 2, 560, 'fx_smoke', {
          speed: { min: 120, max: 420 }, angle: { min: 180, max: 360 }, lifespan: 1400, scale: { start: 0.8, end: 2.6 },
          alpha: { start: 0.55, end: 0 }, tint: 0xe6c28c, emitting: false,
        }).setDepth(18);
        dust.explode(Math.round(26 * fx.particles), W / 2, 560);
        const bits = this.add.particles(W / 2, 520, ATLAS, {
          frame: ['desert_normal_1#1', 'desert_normal_4#4', 'desert_normal_2#2', 'desert_hard#6'],
          speed: { min: 300, max: 800 }, angle: { min: 190, max: 350 }, gravityY: 1300, lifespan: 1600,
          rotate: { start: 0, end: 540 }, scale: { min: 0.15, max: 0.32 }, emitting: false,
        }).setDepth(21);
        bits.explode(Math.round(16 * fx.particles), W / 2, 520);
        this.tweens.add({ targets: shadow, alpha: 0.25, duration: 600 });
        this.tweens.add({ targets: logo, scale: ls * 1.025, y: 338, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      },
    });
    // a light sweep across the logo
    if (fx.level > 0) {
      const sweep = this.add.image(W / 2 - 500, 345, 'fx_strip').setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(90, 560).setAngle(18).setAlpha(0.0).setDepth(21);
      this.tweens.add({ targets: sweep, x: W / 2 + 500, alpha: { from: 0.0, to: 0.35 }, duration: 1300, delay: 1600, repeat: -1, repeatDelay: 4200, ease: 'Sine.inOut' });
      const mask = logo.createBitmapMask();
      sweep.setMask(mask);
    }

    const nl = nextLevel();
    const w = Math.floor(nl / 10);
    const play = new Button(this, W / 2, 722, {
      label: 'שחק', size: 'large', w: 620, h: 132, font: 62, arrow: true, glow: 0xffb94a,
      onClick: () => goto(this, 'Game', { level: nl }),
    });
    const sub = txt(this, W / 2, 805, `${WORLDS[WORLD_IDS[w]].name} · שלב ${levelLabel(nl)}`, 26, { color: '#fff3d6', stroke: '#2b1b0b', strokeW: 5, weight: 700 });
    const worlds = new Button(this, W / 2 - 165, 885, {
      label: 'בחירת עולם', w: 300, h: 92, font: 34, icon: 'icon_star_full', iconScale: 0.9,
      onClick: () => goto(this, 'WorldSelect'),
    });
    const sett = new Button(this, W / 2 + 165, 885, {
      label: 'הגדרות', w: 300, h: 92, font: 34, icon: 'icon_settings', iconScale: 0.9,
      onClick: () => goto(this, 'Settings', { back: 'Menu' }),
    });
    // buttons slide up after the logo lands
    [play, worlds, sett, sub].forEach((b, i) => {
      const y = b.y;
      b.setAlpha(0).setY(y + 80).setDepth(30);
      this.tweens.add({ targets: b, alpha: 1, y, duration: 520, delay: 900 + i * 110, ease: 'Back.out' });
    });
    this.focus = new FocusGroup(this, [play, worlds, sett]);
    play.setFocus(input.lastDevice !== 'mouse' && input.lastDevice !== 'touch');

    txt(this, 90, H - 34, `v${VERSION}`, 20, { color: '#f3e3c3', weight: 700 }).setAlpha(0.7).setDepth(30);
    (window as any).__sk = { scene: 'Menu' };
  }

  update() {
    this.focus.update();
  }
}
