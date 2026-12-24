/* global innerWidth, innerHeight */
// Photographs every screen at every size in SPEC.md, and checks that nothing sticks out.
//   npm run screens                 everything
//   npm run screens -- play8,ghost 360x550,667x320
// Needs "npx vite packages/client" running.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SIZES = ['360x550', '375x629', '390x664', '412x839', '667x320', '750x342', '863x360'];
const SCENES =
  'lobby lobby8 lobbyguest bid1 bid10 bid2 play4 play8 play6 play7 ghost tigress waiting won8 won4 scorecard scorecard8 sheet8 last rules howto menu podium leaderboard'.split(
    ' ',
  );
const scenes = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : SCENES;
const sizes = process.argv[3] ? process.argv[3].split(',') : SIZES;

mkdirSync('.cache/screens', { recursive: true });
const browser = await chromium.launch();
let problems = 0;
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  page.on('pageerror', (error) => {
    problems++;
    console.log(`${size}: ${error.message}`);
  });
  for (const scene of scenes) {
    await page.goto(`http://localhost:5173/scene?name=${scene}`);
    await page.evaluate(() => document.fonts.ready);
    if (scene === 'tigress') await page.locator('[data-card="66"]').click();
    await page.waitForTimeout(scene.startsWith('won') ? 600 : 1300);
    await page.screenshot({ path: `.cache/screens/${scene}-${size}.png` });
    const found = await page.evaluate(() => {
      const seen = [];
      const name = (el) => `${el.className || el.tagName} "${(el.textContent ?? '').slice(0, 24)}"`;
      const shown = (el) => el.checkVisibility() && !el.closest('.unseen');
      for (const el of document.querySelectorAll('button')) {
        if (!shown(el)) continue;
        const box = el.getBoundingClientRect();
        // A back-row card shows only its top; its visible strip is checked by the layout tests.
        if (Math.min(box.width, box.height) < 43.5)
          seen.push(`small target ${name(el)} ${Math.round(box.width)}x${Math.round(box.height)}`);
        const scrolls = el.closest('.sheet-body, .screen');
        if (
          !scrolls &&
          (box.left < -1 ||
            box.top < -1 ||
            box.right > innerWidth + 1 ||
            box.bottom > innerHeight + 1)
        )
          seen.push(`outside ${name(el)}`);
      }
      for (const el of document.querySelectorAll(
        '.chip-facts, .table-bar p, .strip-me, .bid, .bid-foot p, .sheet-body, .levels button',
      ))
        if (shown(el) && el.scrollWidth > el.clientWidth + 1)
          seen.push(`too wide ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
      for (const el of document.querySelectorAll('.bid'))
        if (el.scrollHeight > el.clientHeight + 1)
          seen.push(`too tall ${name(el)} ${el.scrollHeight}>${el.clientHeight}`);
      for (const el of document.querySelectorAll('.trick li, .chip')) {
        const box = el.getBoundingClientRect();
        const hand = document.querySelector('.strip-me')?.getBoundingClientRect();
        if (hand && box.bottom > hand.top + 1 && !el.closest('.rail'))
          seen.push(`under the hand ${name(el)}`);
      }
      return seen;
    });
    for (const problem of found) {
      problems++;
      console.log(`${scene} ${size}: ${problem}`);
    }
  }
  await page.close();
}
await browser.close();
console.log(`${scenes.length * sizes.length} pictures in .cache/screens, ${problems} problem(s)`);
