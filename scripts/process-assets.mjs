// Packs the original PNG cut-outs from assets/ into texture atlases in public/gen/ (no redrawing:
// pixels are copied 1:1, only trimmed padding is kept). Backgrounds are copied as JPG.
// assets/mockups is reference art only and is never copied into the build.
import sharp from 'sharp';
import { readdirSync, mkdirSync, writeFileSync, existsSync, statSync, copyFileSync, readFileSync } from 'fs';
import { join, dirname, basename, extname } from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = join(ROOT, 'assets');
const OUT = join(ROOT, 'public/gen');
mkdirSync(OUT, { recursive: true });

// rebuild only when an input changed
const inputs = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (e.name !== 'mockups') walk(p); } else inputs.push(p); } };
walk(A);
inputs.push(fileURLToPath(import.meta.url));
const stamp = createHash('sha1').update(inputs.sort().map((f) => `${f}:${statSync(f).size}:${statSync(f).mtimeMs}`).join('|')).digest('hex');
const stampFile = join(OUT, 'stamp.json');
if (existsSync(stampFile) && JSON.parse(readFileSync(stampFile, 'utf8')).stamp === stamp && existsSync(join(OUT, 'atlas0.png'))) {
  console.log('assets up to date');
  process.exit(0);
}

const WORLDS = ['desert', 'military', 'factory', 'snow'];
const sprites = [];
const add = (file, key) => sprites.push({ file, key });
for (const w of WORLDS) for (const f of readdirSync(join(A, 'bricks', w))) if (f.endsWith('.png')) add(join(A, 'bricks', w, f), `${w}_${basename(f, '.png')}`);
for (const d of ['paddle_ball', 'powerups', 'ui']) for (const f of readdirSync(join(A, d))) if (f.endsWith('.png') && f !== 'logo.png') add(join(A, d, f), `${d === 'powerups' ? 'pu_' : ''}${basename(f, '.png')}`);

// The cut-outs were keyed off a magenta background and keep a 1-3px purple rim. Recolour only those rim
// pixels with the colour of the nearest clean pixels just inside (no pixel inside the art changes).
async function defringe(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3]);
  const dist = new Uint8Array(w * h).fill(255);
  const R = 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (A(x, y) === 0) continue;
    let best = 255;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (A(x + dx, y + dy) < 100) best = Math.min(best, Math.max(Math.abs(dx), Math.abs(dy)));
    }
    dist[y * w + x] = best;
  }
  const mag = (i) => data[i] - data[i + 1] > 35 && data[i + 2] - data[i + 1] > 20;
  const out = Buffer.from(data);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = dist[y * w + x];
    const i = (y * w + x) * 4;
    if (d > R || data[i + 3] === 0 || !mag(i)) continue;
    let r = 0, g = 0, b = 0, n = 0;
    for (let rad = 2; rad <= 6 && !n; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = (yy * w + xx) * 4;
      if (dist[yy * w + xx] <= R || data[j + 3] < 250 || mag(j)) continue;
      r += data[j]; g += data[j + 1]; b += data[j + 2]; n++;
    }
    if (n) { out[i] = r / n; out[i + 1] = g / n; out[i + 2] = b / n; }
    else { const l = (data[i] * 0.3 + data[i + 1] * 0.5 + data[i + 2] * 0.2) * 0.6; out[i] = out[i + 1] = out[i + 2] = l; }
  }
  return out;
}

// shelf packer, 2px padding + 1px extruded border so linear filtering never bleeds
const PAD = 3;
const MAX = 2048;
const metas = [];
for (const s of sprites) {
  const m = await sharp(s.file).metadata();
  metas.push({ ...s, w: m.width, h: m.height });
}
metas.sort((a, b) => b.h - a.h);
const pages = [];
let page = null;
let x = 0, y = 0, rowH = 0;
for (const s of metas) {
  if (!page || x + s.w + PAD * 2 > MAX) { x = 0; y += rowH; rowH = 0; }
  if (!page || y + s.h + PAD * 2 > MAX) { page = { items: [], h: 0 }; pages.push(page); x = 0; y = 0; rowH = 0; }
  s.x = x + PAD; s.y = y + PAD;
  page.items.push(s);
  x += s.w + PAD * 2;
  rowH = Math.max(rowH, s.h + PAD * 2);
  page.h = Math.max(page.h, y + rowH);
}
for (let i = 0; i < pages.length; i++) {
  const p = pages[i];
  const H = Math.min(MAX, 2 ** Math.ceil(Math.log2(p.h)));
  const comps = [];
  for (const s of p.items) comps.push({ input: await defringe(s.file), raw: { width: s.w, height: s.h, channels: 4 }, left: s.x, top: s.y });
  await sharp({ create: { width: MAX, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(comps).png({ compressionLevel: 9, effort: 8 }).toFile(join(OUT, `atlas${i}.png`));
  const frames = {};
  for (const s of p.items) frames[s.key] = { frame: { x: s.x, y: s.y, w: s.w, h: s.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: s.w, h: s.h }, sourceSize: { w: s.w, h: s.h } };
  writeFileSync(join(OUT, `atlas${i}.json`), JSON.stringify({ frames, meta: { image: `atlas${i}.png`, size: { w: MAX, h: H }, scale: '1' } }));
  console.log(`atlas${i}: ${p.items.length} sprites, ${MAX}x${H}`);
}
// logo separately (big) + backgrounds
{ const m = await sharp(join(A, 'ui/logo.png')).metadata(); await sharp(await defringe(join(A, 'ui/logo.png')), { raw: { width: m.width, height: m.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(OUT, 'logo.png')); }
for (const d of ['sfx', 'music']) { mkdirSync(join(OUT, d), { recursive: true }); for (const f of readdirSync(join(A, 'audio', d))) copyFileSync(join(A, 'audio', d, f), join(OUT, d, f)); }
for (const w of WORLDS) await sharp(join(A, 'backgrounds', `${w}.jpg`)).jpeg({ quality: 88, mozjpeg: true }).toFile(join(OUT, `bg_${w}.jpg`));
writeFileSync(join(OUT, 'pages.json'), JSON.stringify({ pages: pages.length }));
writeFileSync(stampFile, JSON.stringify({ stamp }));
console.log('assets done');
