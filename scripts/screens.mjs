/* global innerWidth, innerHeight, localStorage */
// Photographs every screen at every size in SPEC.md, and checks that nothing sticks out.
//   npm run screens                 everything
//   npm run screens -- play8,ghost 360x550,667x320
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const SIZES = [
  '360x550',
  '375x629',
  '390x664',
  '412x839',
  '667x320',
  '750x342',
  '863x360',
  '820x1106',
  '1180x746',
  '1440x800',
];
const SCENES =
  'lobby lobby8 lobbyguest bid1 bid10 bid2 reveal2 reveal4 reveal8 lord specials captured parrotwin jollywin invited gate fled leadagain yourturn ontarget landed broke chatter6 chatter8 play4 play5 play8 play6 play7 ghost tigress waiting won8 won4 scorecard scorewait revealwait scorecard8 sheet8 last rules howto menu podium leaderboard'.split(
    ' ',
  );
/** Screens outside the table, reached through the real app and a real server. */
const PAGES = ['signin', 'new', 'home', 'profile', 'delete', 'join', 'addbot', 'seat', 'person'];
const scenes =
  process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : [...SCENES, ...PAGES];
const sizes = process.argv[3] ? process.argv[3].split(',') : SIZES;

// Ports of its own, so that a real game on this computer is left alone.
const env = {
  ...process.env,
  PORT: '3999',
  DATA_DIR: mkdtempSync(join(tmpdir(), 'pirate-screens-')),
};
const helpers = [
  'npx tsx packages/server/src/main.ts',
  'npx vite packages/client --port 5199 --strictPort',
].map((command) => spawn(command, { shell: true, env, stdio: 'ignore' }));
const stop = () => {
  for (const { pid } of helpers)
    if (process.platform === 'win32') spawnSync('taskkill', ['/F', '/T', '/PID', String(pid)]);
    else process.kill(pid);
};
process.on('exit', stop);
const HOME = 'http://localhost:5199/';
for (let i = 0; i < 60; i++) {
  const up = await Promise.all(
    [HOME, 'http://localhost:3999/healthz'].map((url) =>
      fetch(url).then(
        () => true,
        () => false,
      ),
    ),
  );
  if (up.every(Boolean)) break;
  await new Promise((resolve) => setTimeout(resolve, 500));
}

const button = (page, name) => page.getByRole('button', { name });
async function signUp(page, name) {
  if (await button(page, 'I’m new here').isVisible()) await button(page, 'I’m new here').click();
  await page.getByLabel('Your name').fill(name);
  await button(page, 'Climb aboard').click();
}
/** Clicks its way to one of PAGES. */
async function walk(page, name) {
  if (name === 'person') {
    await page.goto(`${HOME}scene?name=leaderboard`);
    return page.locator('.board li button').first().click();
  }
  await page.context().clearCookies();
  await page.goto(HOME);
  await page.evaluate(() => localStorage.clear());
  await page.goto(HOME);
  await page.locator('.signin').waitFor();
  if (name === 'signin') return;
  if (name === 'new') return button(page, 'I’m new here').click();
  await page.locator('.names').getByText('Bartholomew IV', { exact: true }).click();
  await page.locator('.home').waitFor();
  if (name === 'home') return;
  if (name === 'profile' || name === 'delete') {
    await button(page, 'Customize profile').click();
    if (name === 'delete') await button(page, 'Delete my profile').click();
    return;
  }
  if (name === 'join') return button(page, 'Join game').click();
  await button(page, 'Play vs bots').click();
  await page.locator('.lobby').waitFor();
  if (name === 'addbot') return button(page, 'Add a bot').click();
  await page.locator('.ship li button').nth(1).click();
}

mkdirSync('.cache/screens', { recursive: true });
const browser = await chromium.launch();
{
  // A family to choose from, one of whom has a game to go back to.
  const page = await browser.newPage();
  for (const name of ['Grandma Jo', 'Benjamin', 'Cleo', 'Dad', 'Bartholomew IV']) {
    await page.goto(HOME);
    await page.evaluate(() => localStorage.clear());
    await page.goto(HOME);
    await page.locator('.signin').waitFor();
    await signUp(page, name);
    await page.locator('.home').waitFor();
  }
  await button(page, 'Play vs bots').click();
  await button(page, 'Set sail!').click();
  await page.locator('.table').waitFor();
  await page.close();
}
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
    if (PAGES.includes(scene)) await walk(page, scene);
    else await page.goto(`${HOME}scene?name=${scene}`);
    await page.evaluate(() => document.fonts.ready);
    if (scene === 'tigress') await page.locator('[data-card="66"]').click();
    await page.waitForTimeout(
      scene.startsWith('reveal')
        ? 6300
        : scene.startsWith('won') || scene.endsWith('win')
          ? 900
          : scene === 'yourturn'
            ? 650
            : scene === 'leadagain'
              ? 2800
              : 1300,
    );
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
      for (const el of document.querySelectorAll('button:not(.hand-card)'))
        if (shown(el) && el.scrollWidth > el.clientWidth + 1)
          seen.push(`spills out ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
      for (const el of document.querySelectorAll('.phase-playing [data-played]'))
        if (Number(window.getComputedStyle(el).opacity) < 0.9)
          seen.push(`played but not to be seen: card ${el.dataset.played}`);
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
stop();
console.log(`${scenes.length * sizes.length} pictures in .cache/screens, ${problems} problem(s)`);
process.exit(problems ? 1 : 0);
