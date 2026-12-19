import Phaser from 'phaser';
import { WORLD_IDS } from '../core/consts';
import { preloadAudio } from '../core/audio';
import { makeFxTextures } from '../fx/textures';
import { ATLAS } from '../ui/kit';
import { debug } from '../core/platform';
import { applyQuality } from '../fx/quality';
import { save, persist } from '../core/save';

// Fragment layout cut from each brick image: 4 pieces on top, 3 below (uneven widths).
export const FRAG_LAYOUT: [number, number, number, number][] = [
  [0, 0, 0.27, 0.5], [0.27, 0, 0.55, 0.47], [0.55, 0, 0.8, 0.52], [0.8, 0, 1, 0.5],
  [0, 0.5, 0.36, 1], [0.36, 0.47, 0.67, 1], [0.67, 0.5, 1, 1],
];

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = document.getElementById('bootbar');
    this.load.on('progress', (p: number) => { if (bar) bar.style.width = `${Math.round(p * 100)}%`; });
    this.load.atlas(ATLAS, 'gen/atlas0.png', 'gen/atlas0.json');
    this.load.image('logo', 'gen/logo.png');
    for (const w of WORLD_IDS) this.load.image(`bg_${w}`, `gen/bg_${w}.jpg`);
    preloadAudio(this);
  }

  create() {
    makeFxTextures(this);
    applyQuality();
    // brick fragments: sub-frames of the original brick images
    const tex = this.textures.get(ATLAS);
    for (const name of tex.getFrameNames()) {
      if (!/^(desert|military|factory|snow)_/.test(name)) continue;
      const f = tex.get(name);
      FRAG_LAYOUT.forEach(([x0, y0, x1, y1], i) => {
        const x = Math.round(f.cutX + x0 * f.width), y = Math.round(f.cutY + y0 * f.height);
        tex.add(`${name}#${i}`, f.sourceIndex, x, y, Math.max(2, Math.round((x1 - x0) * f.width)), Math.max(2, Math.round((y1 - y0) * f.height)));
      });
    }
    if (debug.unlock) {
      const n = parseInt(new URLSearchParams(location.search).get('unlock') || '', 10) || 39;
      for (let i = 0; i < n; i++) { save.done[i] = true; save.stars[i] = Math.max(save.stars[i], [3, 3, 2, 3, 1, 3, 2][i % 7]); }
      persist();
    }
    const boot = document.getElementById('boot');
    if (boot) { boot.style.opacity = '0'; setTimeout(() => boot.remove(), 450); }
    // wait for the embedded Rubik font so the first texts render with it
    const go = () => {
      if (debug.level) this.scene.start('Game', { level: debug.level - 1 });
      else if (debug.scene) this.scene.start(debug.scene, { world: 0, level: 0, preview: true });
      else this.scene.start('Menu');
    };
    const fonts = (document as any).fonts;
    if (fonts?.load) Promise.all([fonts.load('900 40px Rubik'), fonts.load('700 40px Rubik')]).then(go, go);
    else go();
  }
}
