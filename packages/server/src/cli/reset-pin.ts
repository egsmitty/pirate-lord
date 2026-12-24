import { randomInt } from 'node:crypto';
import { hashPin } from '../auth';
import { databaseFile } from '../paths';
import { Store } from '../store';

/** npm run reset-pin -- <name>: gives someone a new random PIN and signs their devices out. */
const name = process.argv.slice(2).join(' ').trim();
const store = new Store(databaseFile());
const profile = name && store.profileByName(name);
if (!profile) {
  const names = store.profiles().map((it) => it.name);
  console.error(name ? `Nobody is called "${name}".` : 'Usage: npm run reset-pin -- <name>');
  console.error(`The crew: ${names.join(', ') || '(nobody yet)'}`);
  process.exitCode = 1;
} else {
  const pin = String(randomInt(10_000)).padStart(4, '0');
  store.setPin(profile.id, await hashPin(pin));
  console.log(`${profile.name}'s new PIN is ${pin}`);
}
store.close();
