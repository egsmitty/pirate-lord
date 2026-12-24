// Bundles the server into plain JavaScript, so that running it needs no TypeScript tools.
import { build } from 'esbuild';

await build({
  entryPoints: {
    main: 'packages/server/src/main.ts',
    'reset-pin': 'packages/server/src/cli/reset-pin.ts',
    export: 'packages/server/src/cli/export.ts',
    import: 'packages/server/src/cli/import.ts',
  },
  outdir: 'packages/server/dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  // Native or CommonJS packages stay in node_modules.
  external: ['better-sqlite3', 'ws', 'qrcode'],
});
console.log('server built');
