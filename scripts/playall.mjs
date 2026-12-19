// Bot run: the autopilot plays the first and last level of every world. Fails on a lost level,
// a timeout or any console error. node scripts/playall.mjs <url> [levels]   (levels default 1,10,11,20,21,30,31,40)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [url = 'http://127.0.0.1:4352/', list = '1,10,11,20,21,30,31,40'] = process.argv.slice(2);
const levels = list.split(',').map(Number);
const speed = process.env.SPEED || '6';
const headed = !!process.env.DISPLAY && !process.env.HEADLESS;
const browser = await chromium.launch({
  headless: !headed,
  executablePath: process.env.CHROME || undefined,
  args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...(headed ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const results = [];
for (const lv of levels) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const t0 = Date.now();
  await page.goto(`${url}?noupdate&level=${lv}&bot&speed=${speed}&seed=${lv * 7}`);
  let res = null, last = null;
  while (Date.now() - t0 < 6 * 60000) {
    await sleep(1500);
    res = await page.evaluate(() => window.__skResult || null).catch(() => null);
    if (res) break;
    last = await page.evaluate(() => window.__sk?.state?.() ?? null).catch(() => null);
    if (last) process.stdout.write(`  level ${lv}: t=${last.time}s left=${last.left} lives=${last.lives} balls=${last.balls}      \r`);
  }
  const secs = Math.round((Date.now() - t0) / 1000);
  const ok = !!res?.win && errors.length === 0;
  if (!ok) failed++;
  results.push({ level: lv, ok, win: !!res?.win, gameTime: res ? Math.round(res.time) : last?.time, stars: res?.stars, score: res?.score, realSecs: secs, errors: errors.slice(0, 5) });
  console.log(`${ok ? 'PASS' : 'FAIL'} level ${lv}: ${res ? (res.win ? 'won' : 'lost') : 'timeout'} game ${res ? Math.round(res.time) : last?.time}s, real ${secs}s, stars ${res?.stars ?? '-'}, errors ${errors.length}${errors.length ? ' ' + errors[0] : ''}`);
  await ctx.close();
}
console.log('RESULT', JSON.stringify(results));
await browser.close();
process.exit(failed ? 1 : 0);
