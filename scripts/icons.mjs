// App icons (build/icon.png, public/icon-*.png) from the game art: desert background + defringed logo.
import sharp from 'sharp';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const bg = join(ROOT, 'assets/backgrounds/desert.jpg');
const logo = join(ROOT, 'public/gen/logo.png');
async function icon(size, out) {
  const b = await sharp(bg).resize(size, size, { fit: 'cover' }).modulate({ brightness: 0.8 }).toBuffer();
  const l = await sharp(logo).resize(Math.round(size * 0.9), Math.round(size * 0.9), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp(b).composite([{ input: l, gravity: 'center' }]).png().toFile(out);
}
await icon(1024, join(ROOT, 'build/icon.png'));
await icon(512, join(ROOT, 'public/icon-512.png'));
await icon(192, join(ROOT, 'public/icon-192.png'));
console.log('icons done');
