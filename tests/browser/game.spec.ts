import { networkInterfaces } from 'node:os';
import { expect, Phone, Server, setSail, test, type Reading } from './crew';

const nothing = () => false;

test('three people and a bot play a whole game', async ({ phone, server }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben', 'Cleo'], 1);
  await Promise.all(crew.map((it) => it.playUntil(nothing)));
  const [ana] = crew;
  for (const { page } of crew) await expect(page.locator('.podium h1')).toContainText(/win/);
  await ana!.button('All 10 rounds').tap();
  await expect(ana!.page.locator('.scores tbody tr')).toHaveCount(4);
  await expect(ana!.page.locator('.scores tbody tr').first().locator('td')).toHaveCount(11);
  await ana!.button('Close').tap();

  // The leaderboard has it, and still has it after a power cut.
  const checkBoard = async () => {
    await ana!.button('Leaderboard').tap();
    // It opens on games without bots, and this one had a bot.
    await expect(ana!.page.getByRole('radio').first()).toHaveText('Humans only');
    await expect(ana!.page.getByRole('radio', { name: 'Humans only' })).toBeChecked();
    await expect(ana!.page.locator('.board')).toContainText('No finished games without bots yet');
    await ana!.page.getByRole('radio', { name: 'All games' }).tap();
    await expect(ana!.page.locator('.board li')).toHaveCount(3);
    await expect(ana!.page.locator('.board')).toContainText('1 game');
    const board = await ana!.page.locator('.board').innerText();
    await ana!.button('Back').tap();
    return board;
  };
  await ana!.button('Home').tap();
  const before = await checkBoard();
  await server.kill();
  await server.start();
  await ana!.page.reload();
  await expect(ana!.page.locator('.home')).toBeVisible();
  expect(await checkBoard()).toBe(before);
});

test('two people and the Ghost, then play again', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben']);
  await expect(crew[0]!.page.locator('.chip.ghost')).toBeVisible();
  await Promise.all(crew.map((it) => it.playUntil(nothing)));
  // Only whoever made the table starts anything.
  await expect(crew[1]!.page.getByText('Ana can start another game.')).toBeVisible();
  await crew[0]!.button('Play again').tap();
  for (const { page } of crew) await expect(page.locator('.ship li')).toHaveCount(2);
});

test('all bids at the same moment', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben', 'Cleo', 'Dan']);
  for (const { page } of crew) {
    // Nobody sees a number before everybody has bid.
    await expect(page.locator('.chip-facts', { hasText: 'Bidding' })).toHaveCount(4);
    await page.locator('.numbers').getByText('1', { exact: true }).tap();
  }
  await Promise.all(crew.map((it) => it.button('Lock it in').tap()));
  // The bids stay until everyone has seen enough of them.
  await Promise.all(
    crew.map(async ({ page }) => {
      await expect(page.locator('.reveal .coin')).toHaveText(['1', '1', '1', '1']);
      await expect(page.locator('.course p')).toContainText('4 bid, only 1 to win');
      await expect(page.locator('.table-bar small')).toHaveText('4 bid, only 1 to win');
      await expect(page.locator('.chip .shown')).toHaveText(['won 0', 'won 0', 'won 0', 'won 0']);
      await expect(page.locator('.chip .coin')).toHaveText(['1', '1', '1', '1']);
    }),
  );
  const [ana, ...others] = crew as [Phone, ...Phone[]];
  await ana.startRound();
  await expect(ana.button('Waiting for 3 more')).toBeDisabled();
  for (const it of others) await expect(it.page.locator('.reveal')).toBeVisible();
  for (const it of others) await it.startRound();
  for (const { page } of crew) await expect(page.locator('.reveal')).toBeHidden();
});

test('a double tap plays one card, and one tap plays none', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben']);
  const [ana, ben] = crew as [Phone, Phone];
  // Round 3, Ana to play, with cards to spare.
  const inRound3 = (now: Reading) =>
    now.round === 3 && now.playable.length > 0 && now.phase === 'playing';
  let stop = false;
  const others = ben.playUntil(() => stop);
  await ana.playUntil(inRound3);
  const { cards, playable } = await ana.read();
  const card = playable.find((it) => it !== 66)!;
  await ana.tapCard(card);
  await expect(ana.page.locator(`[data-card="${card}"]`)).toHaveAttribute('aria-pressed', 'true');
  expect((await ana.read()).cards).toHaveLength(cards.length);
  const box = (await ana.page.locator(`[data-card="${card}"]`).boundingBox())!;
  for (let i = 0; i < 3; i++) await ana.page.touchscreen.tap(box.x + 20, box.y + 14);
  await expect.poll(async () => (await ana.read()).cards).not.toContain(card);
  await ana.page.waitForTimeout(300);
  expect((await ana.read()).cards).toHaveLength(cards.length - 1);
  stop = true;
  await others;
});

test('reload, rotate and a dropped line in the middle of a turn', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana'], 3);
  const [ana] = crew as [Phone];
  await ana.playUntil(
    // Some deals leave no choice all through a round.
    (now) => now.round >= 4 && now.playable.length > 1 && now.phase === 'playing',
  );
  const before = await ana.read();
  const card = before.playable.find((it) => it !== 66)!;

  // Rotating keeps the lifted card.
  await ana.tapCard(card);
  const size = ana.page.viewportSize()!;
  await ana.page.setViewportSize({ width: 667, height: 320 });
  await expect(ana.page.locator('.table.landscape')).toBeVisible();
  await expect(ana.page.locator(`[data-card="${card}"]`)).toHaveAttribute('aria-pressed', 'true');
  await ana.page.setViewportSize(size);
  await expect(ana.page.locator('.table.upright')).toBeVisible();
  await expect(ana.page.locator(`[data-card="${card}"]`)).toHaveAttribute('aria-pressed', 'true');

  // Reloading comes straight back to the same turn.
  await ana.page.reload();
  await expect(ana.page.locator('.hand.active')).toBeVisible();
  expect(await ana.read()).toEqual(before);

  // Without a signal the page says so, and goes on by itself afterwards.
  await ana.loseSignal();
  await expect(ana.page.getByText('Reconnecting…')).toBeVisible();
  ana.cut = false;
  await expect(ana.page.getByText('Reconnecting…')).toBeHidden();
  await ana.play(card);
  await expect.poll(async () => (await ana.read()).cards).not.toContain(card);
});

test('the line drops during bidding', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben']);
  const [ana, ben] = crew as [Phone, Phone];
  await ana.bid(1);
  await expect(ana.button('Locked in')).toBeVisible();
  await ana.loseSignal();
  await expect(ben.page.locator('.chip.away')).toBeVisible();
  // Bidding again without a signal: it is sent when the line is back.
  await ana.page.locator('.numbers').getByText('0', { exact: true }).tap();
  await ana.button('Lock it in').tap();
  ana.cut = false;
  await expect(ana.page.locator('.bid h2')).toHaveText('You bid 0');
  await ben.bid(1);
  for (const { page } of crew)
    await expect(page.locator('.table-bar small')).toHaveText('1 bid, 1 to win');
});

test('a fresh browser takes the seat back by tapping the name', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben']);
  const [ana, ben] = crew as [Phone, Phone];
  await Promise.all(crew.map((it) => it.playUntil((now) => now.round === 2)));
  await expect.poll(async () => (await ana.read()).cards.length).toBe(2);
  const { cards } = await ana.read();
  const other = await phone('Ana');
  await other.page.locator('.names').getByText('Ana', { exact: true }).tap();
  // Her other phone is still on, so it asks first.
  await other.button('I’m Ana').tap();
  await other.button(/Continue/).tap();
  await expect.poll(async () => (await other.read()).cards).toEqual(cards);
  // The old phone says what happened and can take the seat back.
  await expect(ana.page.getByText('You’re playing on another screen')).toBeVisible();
  await ana.button('Play here instead').tap();
  await expect.poll(async () => (await ana.read()).cards).toEqual(cards);
  await expect(other.page.getByText('You’re playing on another screen')).toBeVisible();
  await ben.bid(0);
  await ana.bid(0);
  await expect(ben.page.locator('.table-bar small')).toHaveText('0 bid, 2 to win');
});

test('the server is killed and started again', async ({ phone, server }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben'], 1);
  const [ana, ben] = crew as [Phone, Phone];
  let stop = false;
  const benPlays = ben.playUntil(() => stop);
  await ana.playUntil(
    (now) => now.round === 3 && now.playable.length > 0 && now.phase === 'playing',
  );
  const before = await ana.read();
  await server.kill();
  await expect(ana.page.getByText('Reconnecting…')).toBeVisible();
  await server.start();
  await expect(ana.page.getByText('Reconnecting…')).toBeHidden();
  expect((await ana.read()).cards).toEqual(before.cards);
  stop = true;
  await benPlays;
  await Promise.all(crew.map((it) => it.playUntil((now) => now.round === 5)));
});

test('the host leaves and stays host, and a mate can play on', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben', 'Cleo']);
  const [ana, ben, cleo] = crew as [Phone, Phone, Phone];
  await ana.button('Menu').tap();
  await ana.button('Leave for now').tap();
  await expect(ana.button(/Continue/)).toBeVisible();
  await ben.button(/Let a First Mate play/).tap();
  await expect(cleo.page.locator('.chip em.mate')).toBeVisible();
  await ben.button('Menu').tap();
  await expect(ben.page.getByText('Ana is the host.')).toBeVisible();
  await expect(ben.button('End the game')).toBeHidden();
  await ben.button('Close').tap();
  await Promise.all([ben, cleo].map((it) => it.playUntil((now) => now.round === 3)));
  // Back again: the seat is Ana's at once, and so is the hat.
  await ana.button(/Continue/).tap();
  await expect(ana.page.locator('.table')).toBeVisible();
  await expect(cleo.page.locator('.chip em.mate')).toBeHidden();
  await ana.button('Menu').tap();
  await ana.button('End the game').tap();
  await ana.button('End it').tap();
  for (const { page } of crew) await expect(page.locator('.home')).toBeVisible();
});

test('a profile can be changed, and deleted', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const sheet = ana.page.getByRole('dialog');
  await ana.button('Customize profile').tap();
  await sheet.getByLabel('Your name').fill('Anna');
  await sheet.getByRole('radio', { name: 'Penguin' }).tap();
  await ana.button('Save').tap();
  await expect(sheet).toBeHidden();
  await expect(ana.page.locator('.me')).toContainText('Anna');
  await ana.page.reload();
  await expect(ana.page.locator('.me')).toContainText('Anna');
  await ana.button('Customize profile').tap();
  await ana.button('Delete my profile').tap();
  await expect(ana.button('Delete for good')).toBeDisabled();
  await sheet.getByRole('textbox').fill('anna');
  await ana.button('Delete for good').tap();
  await expect(ana.page.locator('.signin')).toBeVisible();
  await expect(ana.page.getByText('Anna', { exact: true })).toHaveCount(0);
});

test('the captain signs a lost phone out and removes somebody', async ({ phone, server }) => {
  await server.kill();
  await server.start({ FAMILY_PASSPHRASE: 'Kraken Soup', CAPTAIN: 'Ana' });
  const ana = await phone('Ana');
  await ana.unlock('Kraken Soup');
  await ana.signUp();
  await expect(ana.page.locator('.me')).toContainText('Captain');
  const ben = await phone('Ben');
  await ben.unlock('Kraken Soup');
  await ben.signUp();
  await expect(ben.page.locator('.me')).not.toContainText('Captain');
  await ana.page.reload();
  await ana.button('Customize profile').tap();
  await expect(ana.button('Delete my profile')).toBeHidden();
  await ana.button('Manage the crew').tap();
  await ana.button('Sign Ben out').tap();
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).tap();
  await expect(ben.page.getByText('You were signed out by the captain.')).toBeVisible();
  await expect(ben.page.getByLabel('Family passphrase')).toBeVisible();
  await ana.button('Remove Ben').tap();
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Remove' }).tap();
  await expect(ana.page.getByText('Nobody but you so far.')).toBeVisible();
});

test('a friend plays as a guest and is on no list afterwards', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  const sam = await phone('Sam');
  await sam.button('Play as a guest').tap();
  await expect(sam.page.getByRole('checkbox')).toBeChecked();
  await sam.signUp();
  await expect(sam.page.locator('.me')).toContainText('Guest');
  await expect(sam.button('Leaderboard')).toBeHidden();
  await sam.join(code);
  await expect(ana.page.locator('.ship')).toContainText('Sam');
  const other = await phone('Ben');
  await expect(other.page.locator('.names li')).toHaveText([/Ana/]);
});

test('the host leaves the lobby and everyone goes home', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  const ben = await (await phone('Ben')).signUp();
  await ben.join(code);
  await expect(ana.page.locator('.ship li')).toHaveCount(2);
  await ana.button('Leave').tap();
  await ana.button('Stay').tap();
  await expect(ben.page.locator('.lobby')).toBeVisible();
  await ana.button('Leave').tap();
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Leave' }).tap();
  await expect(ben.page.getByText('The host left, so the table is closed.')).toBeVisible();
  for (const { page } of [ana, ben]) await expect(page.locator('.home')).toBeVisible();
});

test('on an iPad the game fills the screen', async ({ phone }) => {
  const ana = await phone('Ana');
  await ana.page.setViewportSize({ width: 820, height: 1106 });
  await ana.signUp();
  await ana.button('Play vs bots').tap();
  await ana.page.getByRole('radio', { name: 'Quick' }).tap();
  await ana.button('Set sail!').tap();
  await ana.playUntil((now) => now.round === 3 && now.playable.length > 0);
  const card = (await ana.page.locator('.hand-card').first().boundingBox())!;
  expect(card.width).toBeGreaterThan(110);
  const table = (await ana.page.locator('.table').boundingBox())!;
  expect(table.width).toBeCloseTo(820, -1);
  expect(table.height).toBeCloseTo(1106, -1);
  // Turned on its side in the middle of the game.
  await ana.page.setViewportSize({ width: 1180, height: 746 });
  await expect(ana.page.locator('.table.landscape')).toBeVisible();
  await ana.playUntil((now) => now.round === 4);
});

test('nothing can be picked between tricks, and the turn is announced', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana'], 2);
  const [ana] = crew as [Phone];
  await ana.playUntil((now) => now.round === 2 && now.canBid);
  // While bidding, cards are only to look at.
  await ana.page.locator('.hand-card').first().tap();
  await expect(ana.page.locator('.hand-card.lifted')).toHaveCount(0);
  await ana.playUntil((now) => now.round === 2 && now.playable.length > 0);
  await expect(ana.page.locator('.your-turn')).toHaveText(/Your turn!|You lead!/);
  await expect(ana.page.locator('.chip.mine.turn')).toHaveText(/You/);
  await expect(ana.page.locator('.trick .now')).toContainText('You');
});

test('a scanned link leads to the table after signing up', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  await expect(ana.page.locator('.address')).toContainText(`/j/${code}`);
  const ben = await phone('Ben', `/j/${code}`);
  await expect(ben.page.getByText(`You’re invited to table ${code}`)).toBeVisible();
  await ben.signUp();
  await expect(ben.page.locator('.ship li')).toHaveCount(2);
  await expect(ana.page.locator('.ship li')).toHaveCount(2);
});

test('a shared link never makes somebody else of you', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  // Dad opens it: no list of names to pick Ana from, but a pirate of his own.
  const dad = await phone('Dad', `/j/${code}`);
  await expect(dad.page.getByLabel('Your name')).toBeVisible();
  await expect(dad.page.locator('.names')).toBeHidden();
  // Even when he goes looking for his name and taps hers, she keeps her seat.
  await dad.button('I’ve played before').tap();
  await dad.page.locator('.names').getByText('Ana', { exact: true }).tap();
  await dad.page.locator('.sheet-back').getByText('I’m new here').tap();
  await dad.signUp();
  await expect(ana.page.locator('.ship li')).toHaveCount(2);
  await expect(ana.page.locator('.ship')).toContainText('Dad');
  await expect(ana.page.getByText('You’re playing on another screen')).toBeHidden();
});

test('a link opened on a phone that is signed in asks who is coming', async ({ phone, server }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  const ben = await (await phone('Ben')).signUp();
  await ben.page.goto(`${server.url}/j/${code}`);
  await expect(ben.page.getByText('Who’s coming aboard?')).toBeVisible();
  await ben.button('I’m Ben').tap();
  await expect(ana.page.locator('.ship li')).toHaveCount(2);
  // Somebody borrows Cleo's phone.
  const cleo = await (await phone('Cleo')).signUp();
  await cleo.page.goto(`${server.url}/j/${code}`);
  await cleo.button('Someone new').tap();
  await cleo.page.getByLabel('Your name').fill('Dora');
  await cleo.button('Climb aboard').tap();
  await expect(ana.page.locator('.ship li')).toHaveCount(3);
  await expect(ana.page.locator('.ship')).toContainText('Dora');
});

test('the host sets the speed for everyone', async ({ phone }) => {
  const ana = await (await phone('Ana')).signUp();
  const code = await ana.create();
  const ben = await (await phone('Ben')).signUp();
  await ben.join(code);
  await ana.page.getByRole('radio', { name: 'Calm' }).tap();
  await expect(ana.page.getByRole('radio', { name: 'Calm' })).toBeChecked();
  await expect(ben.page.getByRole('radio', { name: 'Calm' })).toBeHidden();
  await ana.button('Set sail!').tap();
  await ana.button('Menu').tap();
  await expect(ana.page.getByRole('radio', { name: 'Calm' })).toBeChecked();
  await ana.page.getByRole('radio', { name: 'Quick' }).tap();
  await expect(ana.page.getByRole('radio', { name: 'Quick' })).toBeChecked();
});

test('online, a phone stays signed in but never keeps the passphrase', async ({
  phone,
  server,
}) => {
  await server.kill();
  await server.start({ FAMILY_PASSPHRASE: 'Kraken Soup' });
  const ana = await phone('Ana');
  await ana.unlock('kraken soup');
  await ana.signUp();
  await ana.button('Not you?').tap();
  // Whoever picks up this phone next finds neither names nor passphrase.
  await expect(ana.page.getByLabel('Family passphrase')).toHaveValue('');
  await expect(ana.page.getByText('Ana', { exact: true })).toHaveCount(0);
  const kept = await ana.page.evaluate(() => JSON.stringify(localStorage));
  expect(kept.toLowerCase()).not.toContain('kraken');
  await ana.page.reload();
  await expect(ana.page.getByLabel('Family passphrase')).toHaveValue('');
  await ana.unlock('kraken soup');
  await ana.signIn();
  const other = await phone('Ana');
  await expect(other.page.getByLabel('Family passphrase')).toBeVisible();
  await expect(other.page.getByText('Ana', { exact: true })).toHaveCount(0);
  await other.unlock('rum');
  await expect(other.page.getByText('That wasn’t it')).toBeVisible();
  await expect(other.page.getByText('Ana', { exact: true })).toHaveCount(0);
  await other.unlock('Kraken Soup');
  await other.page.locator('.names').getByText('Ana', { exact: true }).tap();
  // Her own phone has a say in that, also if the new one starts over meanwhile.
  await expect(other.page.getByText('Is it really you, Ana?')).toBeVisible();
  await expect(ana.page.getByText('Is that you?')).toBeVisible();
  await other.page.reload();
  await expect(other.page.getByText('Is it really you, Ana?')).toBeVisible();
  await ana.button(/^No$/).tap();
  await expect(other.page.locator('.signin')).toBeVisible();
  await expect(other.page.getByText('Is it really you, Ana?')).toBeHidden();
  await other.unlock('Kraken Soup');
  await other.page.locator('.names').getByText('Ana', { exact: true }).tap();
  await ana.button('Yes, that’s me').tap();
  await expect(other.page.locator('.home')).toBeVisible();
  await other.page.reload();
  await expect(other.page.locator('.home')).toBeVisible();
});

test('online, whoever scans the code at the table needs no passphrase', async ({
  phone,
  server,
}) => {
  await server.kill();
  await server.start({ FAMILY_PASSPHRASE: 'Kraken Soup' });
  const ana = await phone('Ana');
  await ana.unlock('kraken soup');
  await ana.signUp();
  const code = await ana.create();
  const link = (await ana.page.locator('.qr').getAttribute('data-link'))!;
  expect(link).toContain(`/j/${code}/`);
  const ben = await phone('Ben', new URL(link).pathname);
  await expect(ben.page.getByLabel('Your name')).toBeVisible();
  await expect(ben.page.getByLabel('Family passphrase')).toBeHidden();
  // Who else plays here is not for a guest to see.
  await ben.button('I’ve played before').tap();
  await expect(ben.page.getByLabel('Family passphrase')).toBeVisible();
  await expect(ben.page.getByText('Ana', { exact: true })).toHaveCount(0);
  await ben.signUp();
  await expect(ana.page.locator('.ship li')).toHaveCount(2);
  // An old code is worth nothing: it asks after all.
  const cleo = await phone('Cleo', '/j/ZZZZ/a1B2c3D4e5F6');
  await cleo.page.getByLabel('Your name').fill('Cleo');
  await cleo.button('Climb aboard').tap();
  await expect(cleo.page.getByLabel('Family passphrase')).toBeVisible();
});

test('taps on the bids never start the round or play a card', async ({ phone }) => {
  const { crew } = await setSail(phone, ['Ana', 'Ben']);
  const [ana, ben] = crew as [Phone, Phone];
  const [card] = (await ana.read()).cards;
  await expect(ana.page.locator('.hand-card.deal')).toHaveCount(0); // It has landed.
  const box = (await ana.page.locator(`[data-card="${card}"]`).boundingBox())!;
  const tap = () => ana.page.touchscreen.tap(box.x + box.width / 2, box.y + 20);
  await ana.bid(1);
  await tap(); // The card is lifted, ready for a second tap.
  await ben.bid(0);
  await expect(ana.page.locator('.reveal')).toBeVisible();
  await tap(); // All coins turn over at once.
  // Right where the button appears, faster than anyone could mean it.
  const button = (await ana.button('Start round').boundingBox())!;
  for (let i = 0; i < 2; i++)
    await ana.page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
  await expect(ana.button('Start round')).toBeEnabled();
  await tap();
  await ana.page.waitForTimeout(400);
  await expect(ana.page.locator('.reveal')).toBeVisible();
  await ana.startRound();
  await ben.startRound();
  await expect(ana.page.locator('.reveal')).toBeHidden();
  expect((await ana.read()).cards).toEqual([card]);
});

test('landscape: a game against bots', async ({ phone }) => {
  const ana = await phone('Ana');
  await ana.page.setViewportSize({ width: 667, height: 320 });
  await ana.signUp();
  await ana.button('Play vs bots').tap();
  await ana.page.getByRole('radio', { name: 'Quick' }).tap();
  await ana.button('Set sail!').tap();
  await ana.playUntil(nothing);
  await expect(ana.page.locator('.podium h1')).toContainText(/win/);
});

test('over the home network address, on plain http', async ({ browser }, info) => {
  const address = Object.entries(networkInterfaces())
    .filter(([name]) => !/vEthernet|WSL|VirtualBox|Loopback/i.test(name))
    .flatMap(([, list]) => list ?? [])
    .find(
      (it) => it.family === 'IPv4' && !it.internal && !it.address.startsWith('169.254.'),
    )?.address;
  expect(address, 'this computer has a network address').toBeTruthy();
  const server = new Server(3200 + info.parallelIndex, address);
  await server.start();
  try {
    const crew = [
      await Phone.open(browser, server, 'Ana'),
      await Phone.open(browser, server, 'Ben'),
    ] as const;
    // The point of this test: none of the things that need https are there.
    expect(await crew[0].page.evaluate(() => window.isSecureContext)).toBe(false);
    console.log(`Playing at ${server.url}`);
    await crew[0].signUp();
    const code = await crew[0].create();
    await crew[1].signUp();
    await crew[1].join(code);
    await crew[0].addBot();
    await crew[0].page.getByRole('radio', { name: 'Quick' }).tap();
    await crew[0].button('Set sail!').tap();
    await Promise.all(crew.map((it) => it.playUntil(nothing)));
    for (const it of crew) {
      await expect(it.page.locator('.podium h1')).toContainText(/win/);
      it.check();
      await it.context.close();
    }
  } finally {
    await server.stop();
  }
});
