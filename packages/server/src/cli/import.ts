import { readFileSync } from 'node:fs';
import { databaseFile } from '../paths';
import { Store } from '../store';
import { parseExport, planImport, runImport } from '../transfer';

/** npm run import -- <file> [--yes]: shows who matches whom; with --yes, does it. */
const [file, yes] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run import -- <file> [--yes]');
  process.exit(1);
}
const data = parseExport(readFileSync(file, 'utf8'));
const store = new Store(databaseFile());
const plan = planImport(store, data);
console.log('People matched by name (their games are joined, the PIN here stays):');
for (const { incoming, here } of plan.matches) console.log(`  ${incoming}  ->  ${here}`);
if (!plan.matches.length) console.log('  none');
console.log(`New people (they keep their PIN): ${plan.added.join(', ') || 'none'}`);
console.log(`Games: ${plan.newGames} new, ${plan.knownGames} already here`);
if (yes === '--yes') {
  runImport(store, data);
  console.log('\nImported.');
} else {
  console.log('\nNothing has changed yet. If the matches are right, run it again with --yes');
}
store.close();
