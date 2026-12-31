import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const tag = 'utm_source=chatgpt.com';
const cases = [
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
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end('<title>test</title><link rel="icon" href="data:,">');
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;

  // Use an isolated temporary profile, never the user's existing Chrome session.
  const context = await chromium.launchPersistentContext('', {
    channel: 'chrome',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--disable-background-networking'],
  });
  t.after(() => context.close());
  const session = await context.browser().newBrowserCDPSession();
  await session.send('Extensions.loadUnpacked', {
    path: resolve(process.env.EXTENSION_DIR || 'extension'),
  });
  const page = await context.newPage();
  for (const [input, expected = input] of cases) {
    await t.test(input, async () => {
      await page.goto('about:blank');
      requests.length = 0;
      await page.goto(base + input);
      assert.equal(page.url(), base + expected);
      assert.deepEqual(requests, [expected.split('#')[0]]);
    });
  }
});
