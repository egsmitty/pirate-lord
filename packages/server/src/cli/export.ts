import { writeFileSync } from 'node:fs';
import { databaseFile } from '../paths';
import { Store } from '../store';
import { exportAll } from '../transfer';

/** npm run export -- [file]: writes every profile and finished game to a file. */
const file = process.argv[2] ?? `pirate-lord-${new Date().toISOString().slice(0, 10)}.json`;
const store = new Store(databaseFile());
const data = exportAll(store);
store.close();
writeFileSync(file, JSON.stringify(data));
console.log(`Wrote ${data.profiles.length} people and ${data.games.length} games to ${file}`);
console.log('Keep this file private: it holds PIN hashes, and a 4-digit PIN is easy to work out.');
