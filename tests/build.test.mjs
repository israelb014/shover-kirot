// Checks the processed assets and the web build output (run after `npm run build`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'fs';

const frames = JSON.parse(readFileSync('public/gen/atlas0.json', 'utf8')).frames;
const WORLDS = ['desert', 'military', 'factory', 'snow'];

test('atlas has every brick of every world', () => {
  for (const w of WORLDS)
    for (const k of ['normal_1', 'normal_2', 'normal_3', 'normal_4', 'hard', 'hard_cracked', 'metal_unbreakable', 'explosive'])
      assert.ok(frames[`${w}_${k}`], `${w}_${k}`);
});

test('atlas has paddles, balls, power-ups and UI', () => {
  for (const k of ['paddle_normal', 'paddle_wide', 'paddle_laser', 'ball_steel', 'ball_fire', 'button_large', 'button_small', 'card_frame', 'icon_heart', 'icon_pause'])
    assert.ok(frames[k], k);
  for (const p of ['wide_paddle', 'multi_ball', 'laser', 'slow_ball', 'sticky_ball', 'extra_life', 'shrink_paddle']) assert.ok(frames[`pu_${p}`], p);
});

test('40 levels, 10 per world', () => {
  for (const w of WORLDS) assert.equal(JSON.parse(readFileSync(`src/levels/${w}.json`, 'utf8')).length, 10, w);
});

test('web build has the game, the download page, shots and a versioned service worker', () => {
  assert.ok(existsSync('dist/index.html'));
  assert.ok(existsSync('dist/download/index.html'));
  for (const s of ['menu', 'desert', 'factory', 'snow']) assert.ok(existsSync(`dist/shots/${s}.jpg`), s);
  const sw = readFileSync('dist/sw.js', 'utf8');
  const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
  assert.ok(sw.includes(`shover-kirot-${v}`));
  assert.ok(sw.includes('gen/atlas0.png'));
});

test('mockups are not shipped', () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  assert.ok(!walk('dist').some((f) => /mockup/i.test(f)));
});
