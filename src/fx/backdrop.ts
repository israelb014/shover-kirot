// World backgrounds (the original JPGs) with a slow Ken Burns zoom, a soft centre darkening and the
// per-world ambient effects: sand/dust, rain + sweeping spotlights, sparks + orange flicker, snow + aurora.
import Phaser from 'phaser';
import { W, H, PLAY_L, PLAY_R, type WorldId } from '../core/consts';
import { fx } from './quality';
import { ATLAS } from '../ui/kit';

export const PILLAR_L = PLAY_L - 34;
export const PILLAR_R = PLAY_R + 34;

export function backdrop(scene: Phaser.Scene, world: WorldId, o: { darken?: number; zoom?: boolean; depth?: number; pillars?: boolean } = {}) {
  const img = scene.add.image(W / 2, H / 2, `bg_${world}`);
  const cover = Math.max(W / img.width, H / img.height);
  img.setScale(cover * 1.02).setDepth(o.depth ?? -100);
  if (world === 'snow' && o.zoom !== false && (o as any).pillars) {
    // the snow painting has two vertical seams (x=330 and x=1010 of 1344): scale it so they sit under the ice pillars
    const s = (PILLAR_R - PILLAR_L) / (1010 - 330);
    img.setScale(s).setX(PILLAR_L + (672 - 330) * s);
    scene.tweens.add({ targets: img, scale: s * 1.025, y: H / 2 - 12, duration: 24000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  } else if (o.zoom !== false) {
    // slow, subtle Ken Burns: zoom in ~7% and drift a little, then back
    scene.tweens.add({ targets: img, scale: cover * 1.09, x: W / 2 + 18, y: H / 2 - 10, duration: 24000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  let v: Phaser.GameObjects.Image | null = null;
  if (o.darken !== 0) {
    v = scene.add.image(W / 2, H / 2, 'fx_vignette').setDisplaySize(W, H).setAlpha(o.darken ?? 1).setDepth((o.depth ?? -100) + 1);
  }
  return { img, v };
}

/** Ambient effects. `layerBack` sits behind the bricks, `layerFront` in front of everything but the HUD. */
export function ambient(scene: Phaser.Scene, world: WorldId, depthBack = -90, depthFront = 50) {
  const q = fx.level; // 0 low, 1 medium, 2 high
  const k = [0.35, 0.7, 1][q];
  const objs: Phaser.GameObjects.GameObject[] = [];
  const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { objs.push(o); return o; };

  if (world === 'desert') {
    // blowing sand: fast thin grains from the right, low drifting dust clouds
    add(scene.add.particles(0, 0, 'fx_dot', {
      x: { min: W + 10, max: W + 40 }, y: { min: 120, max: H }, lifespan: { min: 2200, max: 4200 },
      speedX: { min: -900, max: -520 }, speedY: { min: -40, max: 60 }, scale: { min: 0.08, max: 0.22 },
      alpha: { start: 0.75, end: 0 }, tint: [0xf3d39a, 0xe2b877, 0xfff0cc], frequency: 40 / k, quantity: 2,
    }).setDepth(depthFront));
    add(scene.add.particles(0, 0, 'fx_smoke', {
      x: { min: W, max: W + 200 }, y: { min: H * 0.55, max: H + 40 }, lifespan: 9000,
      speedX: { min: -260, max: -140 }, speedY: { min: -20, max: 10 }, scale: { start: 2.2, end: 4.5 },
      alpha: { values: [0, 0.22, 0] } as any, tint: 0xdcb37a, frequency: 900 / k,
    }).setDepth(depthFront - 1));
  }

  if (world === 'military') {
    // two spotlights at the light masts of the background, sweeping slowly
    const masts: [number, number, number][] = [[0.105, 0.265, 0], [0.89, 0.265, 1]];
    for (const [mx, my, i] of masts) {
      const cone = scene.add.image(W * mx, H * my, 'fx_cone').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.28 * (q ? 1 : 0.8)).setDisplaySize(380, 1150).setDepth(depthBack);
      cone.rotation = i ? 0.75 : -0.75;
      scene.tweens.add({ targets: cone, rotation: i ? 0.2 : -0.2, duration: 6500 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      add(cone);
      add(scene.add.image(W * mx, H * my, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setScale(0.9).setAlpha(0.8).setDepth(depthBack));
    }
    add(scene.add.particles(0, 0, 'fx_rain', {
      x: { min: -200, max: W + 100 }, y: -70, lifespan: 1100, speedY: { min: 1500, max: 1900 }, speedX: { min: 220, max: 300 },
      rotate: -9, scaleY: { min: 0.6, max: 1.2 }, scaleX: 1, alpha: { min: 0.25, max: 0.6 }, frequency: 9 / k, quantity: 2,
    }).setDepth(depthFront));
    add(scene.add.particles(0, 0, 'fx_smoke', {
      x: { min: 0, max: W }, y: { min: H * 0.7, max: H }, lifespan: 8000, speedX: { min: -30, max: 30 },
      scale: { start: 2.5, end: 4 }, alpha: { values: [0, 0.12, 0] } as any,
      tint: 0x9aa6b8, frequency: 1200 / k,
    }).setDepth(depthBack));
  }

  if (world === 'factory') {
    // sparks from the molten pots on both sides of the hall
    for (const [sx, dir] of [[W * 0.14, 1], [W * 0.86, -1]] as [number, number][]) {
      add(scene.add.particles(sx, H * 0.62, 'fx_spark', {
        lifespan: { min: 700, max: 1600 }, speed: { min: 250, max: 650 }, angle: dir > 0 ? { min: -95, max: -20 } : { min: -160, max: -85 },
        gravityY: 700, scaleX: { min: 0.3, max: 0.7 }, scaleY: 0.5, alpha: { start: 1, end: 0 },
        tint: [0xffd27a, 0xff9a2e, 0xffe9b0], blendMode: Phaser.BlendModes.ADD, frequency: 60 / k, quantity: 2, rotate: 0,
        emitCallback: (p: Phaser.GameObjects.Particles.Particle) => { p.rotation = Math.atan2(p.velocityY, p.velocityX); },
      } as any).setDepth(depthFront));
    }
    add(scene.add.particles(0, 0, 'fx_dot', {
      x: { min: 0, max: W }, y: H + 10, lifespan: 5000, speedY: { min: -160, max: -60 }, speedX: { min: -30, max: 30 },
      scale: { min: 0.06, max: 0.16 }, alpha: { start: 0.9, end: 0 }, tint: [0xff9a3c, 0xffc56e], blendMode: Phaser.BlendModes.ADD, frequency: 90 / k,
    }).setDepth(depthFront));
    // orange flicker of the furnaces
    const glowL = scene.add.image(W * 0.12, H * 0.62, 'fx_glow').setTint(0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(6).setAlpha(0.35).setDepth(depthBack);
    const glowR = scene.add.image(W * 0.88, H * 0.62, 'fx_glow').setTint(0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setScale(6).setAlpha(0.35).setDepth(depthBack);
    const wash = scene.add.rectangle(W / 2, H / 2, W, H, 0xff6a10, 0.05).setBlendMode(Phaser.BlendModes.ADD).setDepth(depthBack);
    add(glowL); add(glowR); add(wash);
    scene.time.addEvent({
      delay: 70, loop: true, callback: () => {
        const n = 0.28 + Math.random() * 0.16;
        glowL.setAlpha(n); glowR.setAlpha(0.28 + Math.random() * 0.16); wash.setAlpha(0.03 + Math.random() * 0.04);
      },
    });
  }

  if (world === 'snow') {
    // aurora shimmer over the painted one
    const cols = [0x5cffc0, 0x7a8cff, 0x48e0ff];
    for (let i = 0; i < (q ? 3 : 1); i++) {
      const a = scene.add.image(W * (0.3 + i * 0.22), H * (0.1 + i * 0.03), 'fx_aurora').setTint(cols[i]).setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(1100, 420).setAlpha(0.12).setDepth(depthBack).setRotation(-0.12 + i * 0.1);
      scene.tweens.add({ targets: a, alpha: 0.32, x: a.x + 60, duration: 2600 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: i * 500 });
      add(a);
    }
    add(scene.add.particles(0, 0, 'fx_dot', {
      x: { min: -100, max: W + 100 }, y: -20, lifespan: 9000, speedY: { min: 60, max: 170 }, speedX: { min: -50, max: 40 },
      scale: { min: 0.08, max: 0.3 }, alpha: { min: 0.5, max: 0.95 }, frequency: 22 / k, quantity: 1,
    } as any).setDepth(depthFront));
  }
  return objs;
}

/** Glowing ice pillars on both sides of the play area (snow world), built from the ice brick art
 *  and covering the old seam in the snow background, like mockup 06. */
export function icePillars(scene: Phaser.Scene, depth = -80) {
  const out: Phaser.GameObjects.GameObject[] = [];
  for (const x of [PILLAR_L, PILLAR_R]) {
    const glow = scene.add.image(x, H * 0.55, 'fx_strip').setTint(0x9fe6ff).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(170, H * 1.05).setAlpha(0.35).setDepth(depth);
    scene.tweens.add({ targets: glow, alpha: 0.6, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // the pillar: the clear ice brick, nine-sliced and turned upright
    const p = scene.add.nineslice(x, H * 0.56, ATLAS, 'snow_normal_3', H * 1.0, 84, 40, 40, 30, 30).setRotation(Math.PI / 2).setAlpha(0.78).setDepth(depth + 1);
    const shine = scene.add.image(x, H * 0.2, 'fx_strip').setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(40, 260).setAlpha(0.0).setDepth(depth + 2);
    scene.tweens.add({ targets: shine, y: H * 0.95, alpha: { from: 0.0, to: 0.55 }, duration: 2600, repeat: -1, repeatDelay: 2200, ease: 'Sine.inOut', yoyo: false, delay: x > W / 2 ? 1400 : 0 });
    out.push(glow, p, shine);
  }
  return out;
}
