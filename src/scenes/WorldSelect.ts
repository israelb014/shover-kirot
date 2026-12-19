import Phaser from 'phaser';
import { W, H, WORLDS, WORLD_IDS, TOTAL_LEVELS, LEVELS_PER_WORLD } from '../core/consts';
import { Button, FocusGroup, txt, goto, Ring, ATLAS, slice } from '../ui/kit';
import { save, isUnlocked, isWorldUnlocked, completedCount } from '../core/save';
import { music, sfx } from '../core/audio';
import { fx } from '../fx/quality';

const PANEL_W = W / 4;
// winding path of the 10 level nodes inside a panel (level 1 at the bottom)
const PATH: [number, number][] = [
  [-60, 935], [75, 872], [-85, 808], [55, 744], [-55, 680], [95, 616], [-75, 552], [30, 488], [-95, 424], [80, 360],
];

export class WorldSelectScene extends Phaser.Scene {
  focus!: FocusGroup;
  constructor() { super('WorldSelect'); }

  create() {
    (this as any)._leaving = false;
    this.cameras.main.fadeIn(350, 8, 6, 4);
    music(this, 'menu');
    this.cameras.main.setBackgroundColor('#0b0a09');
    const buttons: Button[] = [];

    WORLD_IDS.forEach((wid, wi) => {
      const def = WORLDS[wid];
      const cx = PANEL_W * wi + PANEL_W / 2;
      // panel art: a vertical slice of the world background, with a slow drift
      const img = this.add.image(0, H / 2, `bg_${wid}`);
      const s = (H / img.height) * 1.06;
      img.setScale(s);
      const srcW = PANEL_W / s;
      const cropX = img.width / 2 - srcW / 2 + (wid === 'desert' ? -170 : wid === 'snow' ? 150 : 0);
      img.setCrop(cropX, 0, srcW, img.height);
      img.x = cx - (cropX + srcW / 2 - img.width / 2) * s;
      this.tweens.add({ targets: img, y: H / 2 - 18, duration: 9000 + wi * 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const open = isWorldUnlocked(wi);
      // readability: darken bottom and top a little
      this.add.image(cx, H / 2, 'fx_edge').setDisplaySize(PANEL_W * 1.6, H * 1.1).setAlpha(0.9);
      if (!open) this.add.rectangle(cx, H / 2, PANEL_W, H, 0x0a0a12, 0.55);
      // soft dark seam between panels
      if (wi > 0) this.add.image(PANEL_W * wi, H / 2, 'fx_strip').setTint(0x000000).setDisplaySize(70, H).setAlpha(0.85);

      // world title
      txt(this, cx, 236, def.name, 46, { color: open ? '#ffe9c2' : '#b9b2a8', stroke: '#1a1208', strokeW: 6 });
      const got = save.stars.slice(wi * 10, wi * 10 + 10).reduce((a, b) => a + b, 0);
      const st = this.add.image(cx + 56, 292, ATLAS, 'icon_star_full').setScale(30 / 138);
      txt(this, cx - 10, 292, `${got}/30`, 26, { color: '#fff3d6', stroke: '#1a1208', strokeW: 4, weight: 700 });
      st.x = cx + 62;
      if (!open) {
        txt(this, cx, 640, 'נעול', 54, { color: '#e8e2d8', stroke: '#111', strokeW: 6 });
        txt(this, cx, 700, `השלימו את ${WORLDS[WORLD_IDS[wi - 1]].name}`, 26, { color: '#d9d2c6', stroke: '#111', strokeW: 4, weight: 700 });
      }

      // path dots
      const g = this.add.graphics();
      for (let i = 0; i < PATH.length - 1; i++) {
        const [x0, y0] = PATH[i], [x1, y1] = PATH[i + 1];
        for (let t = 0.2; t < 0.85; t += 0.16) {
          g.fillStyle(0xfff0cc, open ? 0.55 : 0.2);
          g.fillCircle(cx + x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 4);
        }
      }

      for (let li = 0; li < LEVELS_PER_WORLD; li++) {
        const idx = wi * LEVELS_PER_WORLD + li;
        const [px, py] = PATH[li];
        const unlocked = isUnlocked(idx);
        const done = save.done[idx];
        const current = unlocked && !done;
        const b = new Button(this, cx + px, py, {
          label: String(idx + 1), w: 96, h: 76, font: 36,
          tint: !unlocked ? 0x5a5650 : done ? 0xfff2da : 0xffd27a,
          color: unlocked ? '#2b1d0e' : '#4a4640', stroke: unlocked ? '#fff3dc' : '#8a857c',
          onClick: () => {
            if (!unlocked) {
              sfx('metal', { volume: 0.5 });
              this.tweens.add({ targets: b, x: b.x + 8, duration: 50, yoyo: true, repeat: 2 });
              return;
            }
            goto(this, 'Game', { level: idx });
          },
        });
        if (current) {
          const halo = this.add.image(b.x, b.y, 'fx_glow').setTint(def.accent).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6, 1.3).setAlpha(0.5);
          this.tweens.add({ targets: halo, alpha: 0.9, scale: 1.9, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          b.setDepth(2);
          halo.setDepth(1);
        }
        if (unlocked) buttons.push(b);
        // stars under the node
        if (done) {
          for (let k = 0; k < 3; k++) {
            const s2 = this.add.image(b.x + (k - 1) * 24, b.y + 46, ATLAS, k < save.stars[idx] ? 'icon_star_full' : 'icon_star_empty').setScale(26 / 138).setDepth(3);
            if (k < save.stars[idx] && fx.level > 0) this.tweens.add({ targets: s2, scale: 30 / 138, duration: 700 + k * 120, yoyo: true, repeat: -1, delay: (li * 140 + k * 90) % 1200, ease: 'Sine.inOut' });
          }
        }
        b.setAlpha(0);
        this.tweens.add({ targets: b, alpha: unlocked ? 1 : 0.75, duration: 300, delay: 150 + wi * 90 + li * 35 });
      }
    });

    // title bar
    const title = txt(this, W / 2, 78, 'בחירת עולם', 64, { color: '#ffe3a3', stroke: '#2a1a08', strokeW: 6 });
    title.setShadow(0, 4, 'rgba(0,0,0,0.7)', 12, true, true);
    const line = this.add.image(W / 2, 130, 'fx_strip').setTint(0xffd98a).setDisplaySize(520, 3).setAngle(0).setAlpha(0.8);
    line.setRotation(Math.PI / 2); line.setDisplaySize(3, 520);
    void line;

    const back = new Button(this, 118, 74, { label: 'חזור', w: 170, h: 74, font: 32, arrow: false, onClick: () => goto(this, 'Menu') });
    const ring = new Ring(this, W - 92, 84, 50, 0xf2b33c, 0x3a3326, 10, '#ffffff', 30);
    ring.set(completedCount() / TOTAL_LEVELS, `${completedCount()}/${TOTAL_LEVELS}`);
    txt(this, W - 92, 160, 'שלבים', 24, { color: '#f3e3c3', stroke: '#111', strokeW: 4, weight: 700 });
    // stone plate behind the ring, from the button art
    const plate = slice(this, W - 92, 84, 'button_small', 130, 130, 0x6a5e4c, 0.75).setAlpha(0.0);
    void plate;

    this.focus = new FocusGroup(this, [...buttons, back], () => goto(this, 'Menu'));
    const cur = buttons.find((b) => b.depth === 2) ?? buttons[0];
    cur?.setFocus(false);
    (window as any).__sk = { scene: 'WorldSelect' };
  }

  update() { this.focus.update(); }
}
