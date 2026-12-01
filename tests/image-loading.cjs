const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const base = process.env.GAME_URL || 'http://127.0.0.1:8774/';

async function run() {
  const browser = await playwright.chromium.launch({headless:true, executablePath:process.env.BROWSER_EXECUTABLE});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true});
    const errors = [];
    const imageRequests = [];
    let retry = false;
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (request.resourceType() === 'image') imageRequests.push(new URL(request.url()).pathname);
    });
    await page.addInitScript(() => {
      CanvasRenderingContext2D.prototype.roundRect = undefined;
      localStorage.setItem('yudeng_sound', 'off');
      const schedule = window.setTimeout.bind(window);
      // Exercise the loader's stalled-request timeout without waiting 20 seconds twice.
      window.setTimeout = (callback, delay, ...args) => schedule(callback, delay === 20000 ? 4000 : delay, ...args);
    });
    const stall = route => new Promise(resolve => {
      setTimeout(async () => { await route.abort().catch(() => {}); resolve(); }, 8500);
    });
    await page.route('**/assets/web/azhao.webp', route => route.abort());
    await page.route('**/assets/web/terrain.webp', route => retry ? route.continue() : stall(route));
    await page.route('**/assets/terrain.png', route => retry ? route.continue() : route.abort());
    await page.goto(base, {waitUntil:'domcontentloaded'});
    await page.locator('#retry-load').waitFor({state:'visible', timeout:20000});
    assert.match(await page.locator('#load-error-message').textContent(), /1 张图片/);
    assert.ok(imageRequests.some(url => url.endsWith('/assets/azhao.png')), 'failed WebP falls back to PNG');
    const before = imageRequests.length;
    retry = true;
    await page.locator('#retry-load').click();
    await page.waitForFunction(() => !document.getElementById('start').disabled);
    assert.deepEqual(imageRequests.slice(before).map(url => url.split('/').pop()), ['terrain.webp']);
    await page.locator('#start').click();
    await page.locator('#game-screen').waitFor({state:'visible'});
    await page.waitForFunction(() => document.getElementById('game').getContext('2d').getImageData(10,10,1,1).data[3] > 0);

    const gallery = await browser.newPage();
    gallery.on('pageerror', error => errors.push(error.message));
    await gallery.route('**/assets/web/town_day.webp', route => route.abort());
    const dayPng = new RegExp('/river_town_day\\.png$');
    await gallery.route(dayPng, route => route.abort());
    await gallery.goto(base+'visual-assets/');
    await gallery.locator('#preview-status').waitFor({state:'visible'});
    await gallery.unroute(dayPng);
    await gallery.locator('#day').click();
    await gallery.waitForFunction(() => document.body.dataset.ready === 'true');
    await gallery.locator('#preview-status').waitFor({state:'hidden'});
    const stillCount = await gallery.evaluate(() => stillAssets.length);
    assert.ok(stillCount > 0, 'static assets remain visible');
    assert.equal(await gallery.locator('#grid .card').count(), stillCount);
    assert.deepEqual(errors, []);
    console.log('Passed: image fallback, stalled request timeout, failed-image retry, legacy canvas, gallery recovery.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
