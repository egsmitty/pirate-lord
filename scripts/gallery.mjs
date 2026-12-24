// Takes pictures of the /gallery page, to look at the art. Needs "npx vite packages/client" running.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

mkdirSync('.cache/gallery', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1180, height: 900 },
  deviceScaleFactor: 1.5,
});
await page.goto('http://localhost:5173/gallery');
await page.evaluate(() => document.fonts.ready);
await page.waitForSelector('#people');
for (const id of process.argv.length > 2
  ? process.argv.slice(2)
  : ['specials', 'numbers', 'hand', 'small', 'icons', 'crew'])
  await page.locator(`#${id}`).screenshot({ path: `.cache/gallery/${id}.png` });
await browser.close();
