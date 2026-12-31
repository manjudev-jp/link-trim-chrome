import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const tag = 'utm_source=chatgpt.com';
const chatgptCases = [
  [`/?${tag}`, '/'],
  [`/?${tag}#read`, '/#read'],
  [`/?${tag}&a=2#read`, '/?a=2#read'],
  [`/?a=1&${tag}&b=2#read`, '/?a=1&b=2#read'],
  [`/?a=1&${tag}#read`, '/?a=1#read'],
  [`/?a=2&${tag}&utm_source=test&${tag}`, '/?a=2&utm_source=test'],
  [`/?${tag}&${tag}`, '/'],
  [`/?a=b%20c&${tag}&a=+%2B#abc`, '/?a=b%20c&a=+%2B#abc'],
  // The following URLs must remain unchanged.
  [`/?${tag}.example`],
  ['/?utm_source=other'],
  [`/?a=?${tag}`],
  [`/page#?${tag}`],
  [`/?${tag.toUpperCase()}`],
  [`/path&${tag}?a=b`],
  [`/?other_${tag}`],
  ['/?next=https%3A%2F%2Fexample.com%2F%3Futm_source%3Dchatgpt.com'],
];

test('Chrome cleans the navigation before the first HTTP request', async (t) => {
  const requests = [];
  const server = createServer((req, res) => {
    if (req.url !== '/favicon.ico') requests.push(req.url);
    if (req.url.startsWith('/oauth/authorize?')) {
      res.writeHead(302, { Location: loopback + '/finish?code=abc&state=xyz&utm_source=app' });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end('<title>test</title><link rel="icon" href="data:,">');
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  t.after(() => server.close());
  const loopback = 'http://127.0.0.1:' + server.address().port;
  const base = 'http://web.test:' + server.address().port;

  // Use an isolated temporary profile, never the user's existing Chrome session.
  const context = await chromium.launchPersistentContext('', {
    channel: 'chrome',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--disable-background-networking',
      '--no-proxy-server', '--host-resolver-rules=MAP *.test 127.0.0.1'],
  });
  t.after(() => context.close());
  const session = await context.browser().newBrowserCDPSession();
  const { id } = await session.send('Extensions.loadUnpacked', {
    path: resolve(process.env.EXTENSION_DIR || 'extension'),
  });
  const page = await context.newPage();
  const root = 'chrome-extension://' + id + '/';
  const options = await context.newPage();
  await options.goto(root + 'options.html');
  const ready = () => options.waitForSelector('fieldset:enabled', { timeout: 5000 });
  await ready();
  const select = async mode => {
    await options.locator('label:has([value="' + mode + '"])').click();
    await ready();
  };
  const check = async (input, expected = input, origin = base) => {
    await t.test(input, async () => {
      await page.goto('about:blank');
      requests.length = 0;
      await page.goto(origin + input);
      assert.equal(page.url(), origin + expected);
      assert.deepEqual(requests, [expected.split('#')[0]]);
    });
  };
  assert.ok(await options.locator('[value=all]').isChecked());
  await t.test('the compact overview fits a short desktop window and stacks on narrow screens', async () => {
    for (const width of [320, 390, 760, 820, 1160]) {
      await options.setViewportSize({ width, height: 600 });
      const metrics = await options.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        bottom: document.querySelector('fieldset').getBoundingClientRect().bottom,
        height: Math.min(...Array.from(document.querySelectorAll('label'), el => el.offsetHeight)),
      }));
      assert.equal(metrics.width, width);
      assert.ok(metrics.height >= 44);
      if (width >= 760) assert.ok(metrics.bottom <= 600);
    }
  });
  await t.test('bulk ad controls keep the chosen UTM mode', async () => {
    for (const expected of [5, 0]) {
      await options.click('#bulk');
      await ready();
      assert.equal(await options.locator('#extras :checked').count(), expected);
      assert.ok(await options.locator('[value=all]').isChecked());
    }
  });
  const clicks = 'gclid=1&fbclid=2&msclkid=3&ttclid=4&twclid=5';
  await check('/?utm_source=x&utm_campaign=a&utm_extra=1&id=3#top', '/?id=3#top');
  await check('/?id=2&UTM_Medium=Social&x=+%20&utm_new#part', '/?id=2&x=+%20#part');
  await check('/?' + clicks);
  await check('/?q=?utm_medium=email&not_utm_source=hello#utm_name=x');
  await check('/?utm_test=1', '/?utm_test=1', loopback);
  await select('chatgpt');
  for (const pair of chatgptCases) await check(...pair);
  await select('off');
  await check('/?' + tag + '&' + clicks);
  await select('gclid');
  await check('/?' + tag + '&gclid=1&fbclid=2', '/?' + tag + '&fbclid=2');
  for (const key of ['fbclid', 'msclkid', 'ttclid', 'twclid']) await select(key);
  await select('all');
  await options.reload();
  await ready();
  assert.equal(await options.locator('#extras :checked').count(), 5);
  await check('/?' + clicks + '&id=1&UTM_source=hi#part', '/?id=1#part');
  await check('/?fbclid=2&utm_name=&id=1&twclid=2&utm_term=hey&ref=two', '/?id=1&ref=two');
  for (const path of ['/login', '/v2/signin', '/callback', '/auth/start']) {
    await check(path + '?utm_medium=ad&gclid=abc');
  }
  for (const key of ['client_id', 'state', 'code', 'redirect_uri', 'token', 'SAMLRequest',
    'X-Amz-Signature', 'X-Goog-Signature', 'Signature', 'sig']) {
    await check('/?utm_source=a&' + key + '=a%2Bb&gclid=1');
  }
  await check('/?utm_source=app&gclid=1', undefined, base.replace('web.', 'accounts.'));
  await t.test('mock desktop OAuth flow preserves both redirects', async () => {
    const start = '/oauth/authorize?client_id=demo&state=xyz&redirect_uri=' +
      encodeURIComponent(loopback + '/finish') + '&utm_source=app';
    const end = '/finish?code=abc&state=xyz&utm_source=app';
    requests.length = 0;
    await page.goto(base + start);
    assert.equal(page.url(), loopback + end);
    assert.deepEqual(requests, [start, end]);
  });
  await options.fill('#site', base + '/path?secret=ignored');
  await options.click('form button');
  await ready();
  await t.test('duplicate and invalid sites report an inline error', async () => {
    for (const value of ['web.test', 'bad domain', '']) {
      await options.fill('#site', value);
      await options.press('#site', 'Enter');
      assert.equal(await options.getAttribute('#site', 'aria-invalid'), 'true');
      assert.ok(await options.textContent('#validation'));
      assert.equal(await options.locator('#sites button').count(), 1);
    }
    await options.fill('#site', 'valid.example');
    assert.equal(await options.textContent('#validation'), '');
    await options.fill('#site', '');
  });
  await check('/?utm_custom=1');
  await check('/?utm_custom=1', undefined, base.replace('web.', 'sub.web.'));
  await options.click('#sites button');
  await ready();
  await check('/?utm_custom=1', '/');
  const popup = await context.newPage();
  await page.bringToFront();
  await popup.goto(root + 'popup.html');
  await popup.waitForSelector('fieldset:enabled');
  await t.test('compact toolbar summarizes settings and keeps 44px actions', async () => {
    assert.equal(await popup.textContent('#mode'), 'すべて削除');
    assert.equal(await popup.textContent('#ids'), '5種類を削除');
    assert.equal(await popup.textContent('#domain'), 'web.test');
    assert.equal(await popup.getAttribute('#toggle', 'aria-checked'), 'false');
    const box = await popup.locator('body').boundingBox();
    assert.ok(box.width <= 300 && box.height <= 230);
    for (const item of await popup.locator('button').all()) {
      assert.ok((await item.boundingBox()).height >= 44);
    }
  });
  await popup.click('#pause');
  await popup.waitForSelector('fieldset:enabled');
  assert.match(await popup.textContent('#until'), /\d+:\d{2} まで停止中/);
  assert.equal(await popup.textContent('#pause span'), '今すぐ再開');
  await check('/?' + tag + '&gclid=1');
  await popup.click('#pause');
  await popup.waitForSelector('fieldset:enabled');
  await check('/?' + tag + '&gclid=1', '/');
  await popup.click('#toggle', { timeout: 3000 });
  await popup.waitForSelector('fieldset:enabled');
  assert.equal(await popup.getAttribute('#toggle', 'aria-checked'), 'true');
  await t.test('inherited site exclusions are links and long hosts fit in dark mode', async () => {
    const subdomain = 'very-long-subdomain-for-testing-the-popup-layout.web.test';
    await popup.emulateMedia({colorScheme: 'dark', reducedMotion: 'reduce'});
    await page.goto(base.replace('web.test', subdomain));
    await page.bringToFront();
    await popup.reload();
    await popup.waitForSelector('fieldset:enabled');
    assert.equal(await popup.textContent('#domain'), subdomain);
    assert.equal(await popup.getAttribute('#toggle', 'role'), null);
    assert.match(await popup.getAttribute('#toggle', 'aria-label'), /web\.test/);
    assert.ok(await popup.evaluate(() => document.body.scrollWidth <= 300));
    await popup.emulateMedia({colorScheme: 'light', reducedMotion: 'reduce'});
    await page.goto(base);
    await popup.reload();
    await popup.waitForSelector('fieldset:enabled');
  });
  await check('/?' + tag + '&gclid=1');
  await popup.click('#toggle');
  await popup.waitForSelector('fieldset:enabled');
  await check('/?' + tag + '&gclid=1', '/');
  await t.test('the alarm restores filtering when a pause expires', async () => {
    await popup.click('#pause');
    await popup.waitForSelector('fieldset:enabled');
    const remaining = await popup.evaluate(async () =>
      (await chrome.alarms.get('resume-cleaning')).scheduledTime - Date.now());
    assert.ok(remaining > 890000 && remaining <= 900000);
    // Advance the stored expiry and fire the real Chrome alarm without waiting 15 minutes.
    await popup.evaluate(async () => {
      await chrome.storage.session.set({ until: Date.now() - 1000 });
      await chrome.alarms.create('resume-cleaning', { when: Date.now() + 150 });
    });
    for (let i = 0; i < 50; i++) {
      await delay(100);
      const rules = await popup.evaluate(() => chrome.declarativeNetRequest.getSessionRules());
      if (!rules.length) return;
    }
    assert.fail('Session exception still installed after expiry');
  });
  await check('/?utm_source=app&gclid=1', '/');
  await t.test('non-web tabs do not show site controls', async () => {
    await page.goto('about:blank');
    await page.bringToFront();
    await popup.reload();
    await popup.waitForSelector('fieldset:enabled');
    assert.ok(await popup.isHidden('#exception'));
    assert.ok(await popup.isEnabled('#options'));
    assert.ok(await popup.isEnabled('#pause'));
    await page.goto(base);
  });
  if (process.env.CAPTURE_DIR) {
    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'save', changes: { extras: [] } }));
    await options.reload();
    await ready();
    await page.bringToFront();
    await popup.reload();
    await popup.waitForSelector('fieldset:enabled');
    await options.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await options.setViewportSize({width: 1160, height: 640});
    await options.screenshot({path: resolve(process.env.CAPTURE_DIR, 'settings.png'), fullPage: true});
    await popup.locator('body').screenshot({path: resolve(process.env.CAPTURE_DIR, 'toolbar.png')});
  }
});
