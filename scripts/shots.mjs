// Screenshot tour for the mockup comparison loop.
// node scripts/shots.mjs <url> <outdir> [scenario...]
// scenarios: menu world desert military factory snow powerups pause complete gameover settings
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [url = 'http://127.0.0.1:4352/', out = 'docs/polish/tmp', ...want] = process.argv.slice(2);
const all = ['menu', 'world', 'desert', 'military', 'factory', 'snow', 'powerups', 'pause', 'complete', 'gameover', 'settings'];
const scen = want.length ? want : all;
mkdirSync(out, { recursive: true });
const headed = !!process.env.DISPLAY && !process.env.HEADLESS;
const browser = await chromium.launch({
  headless: !headed,
  executablePath: process.env.CHROME || undefined,
  args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--window-size=1920,1080', ...(headed ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
});
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name); };
const scene = (k) => page.waitForFunction((k) => window.__game?.scene?.isActive(k), k, { timeout: 30000 });
const go = async (q, wait = 'Menu') => { await page.goto(url + '?noupdate&seed=3' + q); await scene(wait); };
const LV = { desert: 4, military: 14, factory: 23, snow: 36 };

for (const s of scen) {
  if (s === 'menu') { await go(''); await sleep(3200); await shot('01_main_menu'); }
  if (s === 'world') { await go('&unlock=24'); await page.evaluate(() => {}); await sleep(200); await page.evaluate(() => window.__game.scene.getScene('Menu').scene.start('WorldSelect')); await scene('WorldSelect'); await sleep(1600); await shot('02_world_select'); }
  if (LV[s]) {
    await go(`&level=${LV[s]}`, 'Game');
    await sleep(1500);
    await page.evaluate(() => { window.__sk.launch(); window.__sk.god(true); window.__sk.bot(true); });
    await sleep(2600);
    const n = { desert: '03_game_desert', military: '04_game_military', factory: '05_game_factory', snow: '06_game_snow' }[s];
    await shot(n);
  }
  if (s === 'powerups') {
    await go('&level=18&power=laser,multi_ball', 'Game');
    await sleep(1400);
    await page.evaluate(() => { window.__sk.god(true); window.__sk.bot(true); window.__sk.launch(); });
    await sleep(900);
    await page.evaluate(() => { window.__sk.power('multi_ball'); window.__sk.drop('extra_life'); window.__sk.drop('fire_ball'); window.__sk.explode(); });
    await sleep(500);
    await page.evaluate(() => { window.__sk.drop('wide_paddle'); window.__sk.explode(); });
    await sleep(350);
    await shot('07_powerups_moment');
  }
  if (s === 'pause') {
    await go('&level=7', 'Game');
    await sleep(1500);
    await page.evaluate(() => { window.__sk.launch(); window.__sk.god(true); window.__sk.bot(true); });
    await sleep(2500);
    await page.evaluate(() => window.__sk.pause());
    await scene('Pause'); await sleep(700); await shot('08_pause');
  }
  if (s === 'complete') {
    await go('&level=4', 'Game');
    await sleep(1400);
    await page.evaluate(() => { window.__sk.launch(); window.__sk.god(true); window.__sk.bot(true); window.__sk.clearAllBut(1); });
    await scene('Complete'); await sleep(2600); await shot('09_level_complete');
  }
  if (s === 'gameover') {
    await go('&level=14', 'Game');
    await sleep(1400);
    await page.evaluate(() => { window.__sk.launch(); window.__sk.bot(true); window.__sk.god(true); });
    await sleep(1800);
    await page.evaluate(() => { window.__sk.god(false); window.__sk.bot(false); window.__sk.loseAll(); });
    await scene('GameOver'); await sleep(1500); await shot('10_game_over');
  }
  if (s === 'settings') { await go('&scene=Settings', 'Settings'); await sleep(900); await shot('11_settings'); }
}
console.log('ERRORS', errors.length ? errors.slice(0, 20).join('\n') : 'none');
await browser.close();
