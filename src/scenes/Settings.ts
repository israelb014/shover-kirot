import Phaser from 'phaser';
import { W, H } from '../core/consts';
import { Button, FocusGroup, txt, slice, ATLAS, goto } from '../ui/kit';
import { settings, persist, type Settings, type Quality } from '../core/save';
import { applyMusicVolume, sfx, music } from '../core/audio';
import { applyQuality } from '../fx/quality';
import { backdrop } from '../fx/backdrop';
import { VERSION, vibrate } from '../core/platform';
import { input } from '../core/input';

const TEXT = '#2b2118';
const ROW_W = 960;

export class SettingsScene extends Phaser.Scene {
  focus!: FocusGroup;
  overlay = false;
  snap!: Settings;
  refreshers: (() => void)[] = [];
  constructor() { super('Settings'); }

  create(d: { overlay?: boolean; back?: string }) {
    (this as any)._leaving = false;
    this.overlay = !!d?.overlay;
    this.snap = { ...settings };
    this.refreshers = [];
    if (this.overlay) this.add.rectangle(W / 2, H / 2, W, H, 0x0b0806, 0.55).setInteractive();
    else {
      this.cameras.main.fadeIn(300, 8, 6, 4);
      backdrop(this, 'desert', { darken: 0 });
      this.add.rectangle(W / 2, H / 2, W, H, 0x1a120a, 0.45);
      music(this, 'menu');
    }
    const c = this.add.container(W / 2, H / 2);
    // panel: the light stone of the button art, nine-sliced large, with a darker header
    c.add(slice(this, 0, -10, 'button_small', 1080, 840, 0xfff3e2));
    c.add(slice(this, 0, -370, 'button_small', 1040, 130, 0x9c8d78, 1));
    const gear = this.add.image(0, -372, ATLAS, 'icon_settings').setScale(62 / 114);
    const title = txt(this, 30, -372, 'הגדרות', 58, { color: '#fff4dc', stroke: '#3a2a14', strokeW: 5 });
    gear.x = title.x - title.width / 2 - 34;
    c.add([gear, title]);

    const items: Button[] = [];
    const row = (y: number, label: string, icon: string | null) => {
      c.add(slice(this, 0, y, 'button_small', ROW_W, 96, 0xfffbf3, 0.9));
      c.add(txt(this, ROW_W / 2 - 150, y - 1, label, 38, { color: TEXT, shadow: false }));
      if (icon) c.add(this.add.image(ROW_W / 2 - 50, y, ATLAS, icon).setScale(50 / 114).setTint(0x5a4a36));
    };

    // sound + music: slider + percentage + on/off toggle
    const volumeRow = (y: number, label: string, icon: string, key: 'sfx' | 'music', onKey: 'sfxOn' | 'musicOn') => {
      row(y, label, icon);
      const tx = -60, tw = 300;
      c.add(this.add.image(tx + tw / 2 + 40, y, ATLAS, 'icon_sound').setScale(34 / 114).setTint(0x6a5a46));
      const track = slice(this, tx, y, 'button_small', tw, 26, 0xb8b0a4, 0.36);
      const fill = slice(this, tx + tw / 2, y, 'button_large', tw, 22, 0xffe3a0, 0.36).setOrigin(1, 0.5);
      const knob = this.add.image(tx, y, ATLAS, 'ball_steel').setScale(42 / 162);
      const pct = txt(this, -290, y, '', 32, { color: TEXT, shadow: false, weight: 700 });
      c.add([track, fill, knob, pct]);
      const zone = this.add.zone(tx, y, tw + 40, 70).setInteractive({ useHandCursor: true });
      c.add(zone);
      const set = (v: number) => {
        settings[key] = Phaser.Math.Clamp(Math.round(v * 20) / 20, 0, 1);
        if (key === 'music') applyMusicVolume();
        refresh();
      };
      const refresh = () => {
        const v = settings[key];
        knob.x = tx - tw / 2 + v * tw;
        fill.width = Math.max(30, v * tw) / 0.36;
        fill.x = knob.x;
        fill.setVisible(v > 0.02);
        pct.setText(`${Math.round(v * 100)}%`);
        [track, fill, knob, pct].forEach((o) => o.setAlpha(settings[onKey] ? 1 : 0.45));
      };
      const fromPointer = (p: Phaser.Input.Pointer) => set((p.x - (W / 2 + tx - tw / 2)) / tw);
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => { fromPointer(p); zone.setData('drag', true); });
      this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (zone.getData('drag') && p.isDown) fromPointer(p); });
      this.input.on('pointerup', () => { if (zone.getData('drag')) { zone.setData('drag', false); if (key === 'sfx') sfx('hit'); } });
      const tog = this.toggle(c, -410, y, () => settings[onKey], (on) => { settings[onKey] = on; if (key === 'music') applyMusicVolume(); refresh(); });
      // keyboard: the toggle button gets focus; left/right on it change the volume
      (tog as any).adjust = (d: number) => { set(settings[key] + d * 0.05); if (key === 'sfx') sfx('hit', { volume: 0.5 }); };
      items.push(tog);
      refresh();
      this.refreshers.push(refresh);
    };
    volumeRow(-245, 'צלילים', 'icon_sound', 'sfx', 'sfxOn');
    volumeRow(-133, 'מוזיקה', 'icon_music', 'music', 'musicOn');

    row(-21, 'רטט', 'icon_vibration');
    const vibLabel = txt(this, -280, -22, '', 32, { color: TEXT, shadow: false, weight: 700 });
    c.add(vibLabel);
    const vt = this.toggle(c, -410, -21, () => settings.vibration, (on) => { settings.vibration = on; vibLabel.setText(on ? 'פעיל' : 'כבוי'); if (on) vibrate(40); });
    vibLabel.setText(settings.vibration ? 'פעיל' : 'כבוי');
    items.push(vt);

    row(91, 'איכות גרפיקה', null);
    const qs: [Quality, string][] = [['auto', 'אוטומטי'], ['high', 'גבוהה'], ['medium', 'בינונית'], ['low', 'נמוכה']];
    const segs: Button[] = [];
    qs.forEach(([q, label], i) => {
      const b = new Button(this, 100 - i * 172, 91, { label, w: 168, h: 84, font: 28, tint: 0xd8d0c4, color: TEXT, stroke: '#fff6e8', onClick: () => { settings.quality = q; applyQuality(); paint(); } });
      c.add(b);
      segs.push(b);
      items.push(b);
    });
    const paint = () => segs.forEach((b, i) => {
      const on = qs[i][0] === settings.quality;
      b.bg.setTint(on ? 0xffd77a : 0xd8d0c4);
      (b as any)._tint = on ? 0xffd77a : 0xd8d0c4;
    });
    paint();

    c.add(txt(this, 0, 180, `גרסה ${VERSION}`, 26, { color: '#6a5a46', shadow: false, weight: 700 }));
    const ok = new Button(this, -330, 290, { label: 'אישור', size: 'large', w: 300, h: 100, font: 44, tint: 0xa6e08e, color: '#ffffff', stroke: '#2a5a1a', onClick: () => this.close(true) });
    const back = new Button(this, 350, 290, { label: 'חזור', w: 230, h: 90, font: 36, onClick: () => this.close(false) });
    c.add([ok, back]);
    items.push(ok, back);
    c.setScale(0.9).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 300, ease: 'Back.out' });
    this.focus = new FocusGroup(this, items, () => this.close(false));
    if (input.lastDevice === 'key' || input.lastDevice === 'pad') items[0].setFocus(true);
    (window as any).__sk = { ...(window as any).__sk, scene: this.overlay ? (window as any).__sk?.scene : 'Settings', overlay: 'Settings' };
  }

  toggle(c: Phaser.GameObjects.Container, x: number, y: number, get: () => boolean, set: (on: boolean) => void) {
    const b = new Button(this, x, y, { label: '', w: 104, h: 52, font: 10, tint: 0xb0a89c, onClick: () => { set(!get()); paint(); } });
    const knob = this.add.image(0, 0, ATLAS, 'ball_steel').setScale(44 / 162);
    b.add(knob);
    const paint = () => {
      const on = get();
      b.bg.setTint(on ? 0xffd36a : 0xb0a89c);
      (b as any)._tint = on ? 0xffd36a : 0xb0a89c;
      this.tweens.add({ targets: knob, x: on ? 26 : -26, duration: 140, ease: 'Sine.out' });
    };
    knob.x = get() ? 26 : -26;
    paint();
    c.add(b);
    return b;
  }

  close(keep: boolean) {
    if (!keep) {
      Object.assign(settings, this.snap);
      applyMusicVolume();
      applyQuality();
    }
    persist();
    if (this.overlay) { this.scene.stop(); this.scene.resume('Pause'); }
    else goto(this, 'Menu');
  }

  update() {
    // left/right on a focused volume toggle changes the volume
    const f = this.focus.items.find((b) => b.focused) as any;
    if (f?.adjust && (input.justDown('left') || input.justDown('right'))) {
      f.adjust(input.justDown('left') ? -1 : 1);
      input.consume('left'); input.consume('right');
    }
    this.focus.update();
  }
}
