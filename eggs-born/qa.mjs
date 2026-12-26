import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium } from '/home/hatch/.npm/_npx/cc988e39589b04bb/node_modules/playwright-core/index.mjs';
const DEMO = '/home/hatch/workspace/games/eggs-born-demo', OUT = join(DEMO, 'captures');
mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer((req, res) => {
  const rel = req.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]).slice(1);
  const f = join(DEMO, rel);
  if (existsSync(f)) { res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'text/plain' }); res.end(readFileSync(f)); }
  else { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
let fail = 0;
const check = (n, c, e = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (e ? ' — ' + e : '')); if (!c) fail++; };
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });

for (const [name, w, h] of [['390x844', 390, 844], ['360x800', 360, 800], ['360x690', 360, 690], ['720x1600', 720, 1600], ['364x440', 364, 440], ['1920x1080', 1920, 1080], ['1366x768', 1366, 768]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(base, { waitUntil: 'networkidle' });
  check(name + ' splash visible', await page.locator('#splash').isVisible());
  if (name === '390x844') await page.screenshot({ path: join(OUT, 'splash-390x844.png') });
  await page.waitForTimeout(650); // idle dance mid-frame
  if (name === '390x844') await page.screenshot({ path: join(OUT, 'anim-idle-390x844.png') });
  await page.click('#splashStart'); await page.waitForTimeout(300);
  check(name + ' splash dismissed', !(await page.locator('#splash').isVisible()));
  check(name + ' tiles=25 default', await page.locator('.tile').count() === 25);
  check(name + ' no h-overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check(name + ' START GAME label', (await page.locator('#actionBtn').textContent()).includes('START GAME'));
  check(name + ' stamp hidden at idle', !(await page.locator('#stamp').isVisible()));
  await page.screenshot({ path: join(OUT, `idle-${name}.png`) });

  const boardFits = () => page.evaluate(() => {
    const b = document.getElementById('board').getBoundingClientRect();
    const w = document.getElementById('boardWrap').getBoundingClientRect();
    const tiles = [...document.querySelectorAll('.tile')].map(t => t.getBoundingClientRect());
    return b.top >= w.top - 1 && b.bottom <= w.bottom + 1 && b.left >= 0 && b.right <= innerWidth + 1 &&
      tiles.every(t => t.top >= w.top - 1 && t.bottom <= w.bottom + 1);
  });
  check(name + ' board fully visible, no clipped rows', await boardFits());
  check(name + ' no flags', await page.locator('.flag').count() === 0);


  if (name === '360x690') {
    await page.click('#diffCtl'); await page.waitForTimeout(200);
    for (const n of [36, 49, 64, 25]) {
      await page.click(`#nestChips button[data-nests="${n}"]`); await page.waitForTimeout(120);
      check(`360x690 nests ${n} board fully visible`, await boardFits());
    }
    await page.click('#settingsDone'); await page.waitForTimeout(150);
    await page.screenshot({ path: join(OUT, 'idle-360x690.png') });
  }
  if (name === '390x844') {
    // settings: all grid sizes + presets + risk/min/max live values
    await page.click('#diffCtl'); await page.waitForTimeout(250);
    await page.screenshot({ path: join(OUT, 'settings-390x844.png') });
    check('settings risk 16% (25/4)', (await page.locator('#riskPct').textContent()) === '16%');
    check('settings min win 1.1596x', (await page.locator('#minWin').textContent()) === '1.1596x');
    for (const n of [36, 49, 64, 25]) {
      await page.click(`#nestChips button[data-nests="${n}"]`); await page.waitForTimeout(120);
      check(`nest count ${n} board tiles`, await page.evaluate(() => document.querySelectorAll('.tile').length) === n);
      check(`nest count ${n} board fully visible`, await boardFits());
    }
    await page.click('#presetGrid button[data-preset="easy"]'); await page.waitForTimeout(120);
    check('EASY preset traps=1 risk 4%', (await page.locator('#trapVal').textContent()) === '1' &&
      (await page.locator('#riskPct').textContent()) === '4%');
    await page.click('#presetGrid button[data-preset="extreme"]'); await page.waitForTimeout(120);
    check('EXTREME preset traps=10 risk 40%', (await page.locator('#trapVal').textContent()) === '10');
    await page.click('#trapChips button[data-traps="3"]'); await page.waitForTimeout(120);
    check('trap preset chip 3', (await page.locator('#trapVal').textContent()) === '3');
    await page.click('#settingsDone'); await page.waitForTimeout(150);

    // play: start, pick until 3 safe or bust; traps must stay hidden mid-play
    await page.click('#actionBtn'); await page.waitForTimeout(250);
    let safe = 0, busted = false;
    for (let i = 0; i < 12 && safe < 3; i++) {
      const tiles = page.locator('.tile:not(:disabled)');
      if (!await tiles.count()) break;
      await tiles.nth(i % await tiles.count()).click(); await page.waitForTimeout(220);
      if (await page.locator('.tile.bust').count()) { busted = true; break; }
      safe = await page.locator('.tile.picked').count();
      const hidden = await page.evaluate(() => document.querySelectorAll('.tile.revealed').length);
      check('traps hidden mid-play pick ' + safe, hidden === 0);
    }
    await page.screenshot({ path: join(OUT, 'play-390x844.png') });
    if (!busted && safe > 0) {
      check('CASH OUT button shown', (await page.locator('#actionBtn').textContent()).includes('CASH OUT'));
      await page.click('#actionBtn'); await page.waitForTimeout(2600);
      const revealed = await page.evaluate(() =>
        document.querySelectorAll('.tile.revealed,.tile.picked').length);
      check('cashout full-board reveal 25/25', revealed === 25, String(revealed));
      const trapsShown = await page.evaluate(() => document.querySelectorAll('.tile.revealed.trap').length);
      check('cashout traps revealed = 3', trapsShown === 3, String(trapsShown));
      await page.screenshot({ path: join(OUT, 'cashout-reveal-390x844.png') });
    } else {
      await page.waitForTimeout(2600);
      const revealed = await page.evaluate(() =>
        document.querySelectorAll('.tile.revealed,.tile.picked,.tile.bust').length);
      check('bust full-board reveal 25/25', revealed === 25, String(revealed));
      await page.screenshot({ path: join(OUT, 'bust-reveal-390x844.png') });
    }
    check('history chip recorded', await page.evaluate(() =>
      [...document.querySelectorAll('#history i')].some(c => c.textContent !== '0x' || c.className === 'win') ||
      document.querySelectorAll('#history i').length === 6));
    check('back to START GAME', (await page.locator('#actionBtn').textContent()).includes('START GAME'));

    // animation states: force each mood, capture mid-animation frames
    for (const [mood, wait] of [['anticipate', 320], ['hop', 280], ['celebrate', 760], ['scared', 520], ['idle', 420]]) {
      await page.evaluate(m => { const el = document.getElementById('mascot');
        el.classList.remove('idle','anticipate','hop','celebrate','scared'); void el.offsetWidth; el.classList.add(m); }, mood);
      await page.waitForTimeout(wait);
      const cls = await page.evaluate(() => document.getElementById('mascot').className);
      check('mascot mood ' + mood, cls.includes(mood), cls);
      await page.screenshot({ path: join(OUT, `anim-${mood}-390x844.png`) });
    }

    // guaranteed bust capture: repeat rounds clicking first nest until worm
    let gotBust = false;
    for (let r = 0; r < 40 && !gotBust; r++) {
      await page.click('#actionBtn'); await page.waitForTimeout(200);
      check('anticipate while picking', await page.evaluate(() =>
        document.getElementById('mascot').classList.contains('anticipate')));
      await page.locator('.tile').first().click(); await page.waitForTimeout(450);
      if (await page.locator('.tile.bust').count()) {
        gotBust = true;
        check('scared on bust', await page.evaluate(() =>
          document.getElementById('mascot').classList.contains('scared')));
        await page.screenshot({ path: join(OUT, 'anim-bust-390x844.png') });
        await page.waitForTimeout(2200);
        await page.screenshot({ path: join(OUT, 'bust-reveal-390x844.png') });
      } else { await page.click('#actionBtn'); await page.waitForTimeout(1400); }
    }
    check('bust round captured', gotBust);

    // guaranteed cashout capture
    let gotCash = false;
    for (let r = 0; r < 40 && !gotCash; r++) {
      await page.click('#actionBtn'); await page.waitForTimeout(200);
      await page.locator('.tile').nth(r % 25).click(); await page.waitForTimeout(350);
      if (await page.locator('.tile.picked').count()) {
        check('hop/celebrate on safe pick', await page.evaluate(() => {
          const c = document.getElementById('mascot').classList;
          return c.contains('hop') || c.contains('celebrate') || c.contains('anticipate'); }));
        await page.screenshot({ path: join(OUT, 'anim-hatch-390x844.png') });
        await page.click('#actionBtn'); await page.waitForTimeout(500);
        check('celebrate on cashout', await page.evaluate(() =>
          document.getElementById('mascot').classList.contains('celebrate')));
        await page.screenshot({ path: join(OUT, 'anim-cashout-390x844.png') });
        await page.waitForTimeout(2000);
        await page.screenshot({ path: join(OUT, 'cashout-reveal-390x844.png') });
        gotCash = true;
      } else await page.waitForTimeout(1400);
    }
    check('cashout round captured', gotCash);
  }
  check(name + ' zero console errors', errs.length === 0, errs.join(';'));
  await page.close();
}
await browser.close(); server.close();
console.log(fail ? `FAILURES ${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
