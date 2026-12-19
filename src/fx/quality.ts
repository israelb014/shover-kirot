// Graphics quality: low / medium / high, or auto (starts from the device class and steps down when the
// frame rate stays low). Controls particle counts and bloom.
import { settings, type Quality } from '../core/save';
import { platform, debug } from '../core/platform';

export const fx = {
  level: 2 as 0 | 1 | 2,
  get particles() { return [0.35, 0.7, 1][this.level]; },
  get bloom() { return this.level === 2; },
  get glow() { return this.level >= 1; },
};

export function applyQuality() {
  const q: Quality = (debug.quality as Quality) || settings.quality;
  if (q === 'low') fx.level = 0;
  else if (q === 'medium') fx.level = 1;
  else if (q === 'high') fx.level = 2;
  else fx.level = autoLevel;
}

let autoLevel: 0 | 1 | 2 = platform() === 'android' ? 1 : 2;
let samples: number[] = [];
/** Called once per frame with the frame time; only acts in auto mode. */
export function sampleFrame(dtMs: number) {
  if (((debug.quality as Quality) || settings.quality) !== 'auto') return;
  samples.push(dtMs);
  if (samples.length < 180) return;
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  samples = [];
  if (avg > 24 && autoLevel > 0) { autoLevel = (autoLevel - 1) as 0 | 1; fx.level = autoLevel; }
}
export const qualityLabel = () => ['נמוכה', 'בינונית', 'גבוהה'][fx.level];
