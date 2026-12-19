// Sound effects and music (CC0 files in public/gen/sfx and public/gen/music, see CREDITS.md).
import Phaser from 'phaser';
import { settings } from './save';

export const SFX = ['hit', 'break', 'metal', 'explosion', 'laser', 'powerup', 'lose', 'win', 'click', 'crack'] as const;
export type Sfx = (typeof SFX)[number];
export const MUSIC = ['menu', 'desert', 'military', 'factory', 'snow'] as const;
export type Music = (typeof MUSIC)[number];

let game: Phaser.Game | null = null;
let current: Phaser.Sound.BaseSound | null = null;
let currentKey = '';
const lastPlay: Record<string, number> = {};

export function initAudio(g: Phaser.Game) { game = g; }

export function preloadAudio(scene: Phaser.Scene) {
  for (const s of SFX) scene.load.audio(`sfx_${s}`, `gen/sfx/${s}.mp3`);
}
export function preloadMusic(scene: Phaser.Scene, key: Music) {
  if (!scene.cache.audio.exists(`mus_${key}`)) scene.load.audio(`mus_${key}`, `gen/music/${key}.mp3`);
}

export function sfx(name: Sfx, opts: { rate?: number; volume?: number; detune?: number } = {}) {
  if (!game || !settings.sfxOn || settings.sfx <= 0) return;
  if (!game.cache.audio.exists(`sfx_${name}`)) return;
  const now = performance.now();
  // avoid stacking the same sound dozens of times in one frame (explosion chains)
  if (now - (lastPlay[name] || 0) < 28) return;
  lastPlay[name] = now;
  try {
    game.sound.play(`sfx_${name}`, { volume: (opts.volume ?? 1) * settings.sfx, rate: opts.rate ?? 1, detune: opts.detune ?? 0 });
  } catch { /* audio locked */ }
}

/** Starts (or keeps) a looping track. Loads it on demand so the first screen appears quickly. */
export function music(scene: Phaser.Scene, key: Music) {
  if (!game) return;
  if (currentKey === key && current) { applyMusicVolume(); return; }
  const k = `mus_${key}`;
  const start = () => {
    if (currentKey !== key) return;
    const old = current;
    if (old) scene.tweens.add({ targets: old, volume: 0, duration: 600, onComplete: () => old.destroy() });
    current = game!.sound.add(k, { loop: true, volume: 0 });
    current.play();
    scene.tweens.add({ targets: current, volume: musicVolume(), duration: 900 });
  };
  currentKey = key;
  if (game.cache.audio.exists(k)) start();
  else {
    scene.load.audio(k, `gen/music/${key}.mp3`);
    scene.load.once(Phaser.Loader.Events.COMPLETE, start);
    scene.load.start();
  }
}

const musicVolume = () => (settings.musicOn ? settings.music * 0.7 : 0);
export function applyMusicVolume() {
  if (current) (current as any).volume = musicVolume();
}

export function unlockAudio() {
  const ctx = (game?.sound as any)?.context as AudioContext | undefined;
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}
