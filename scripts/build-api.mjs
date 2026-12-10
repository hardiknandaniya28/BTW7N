import path from 'node:path';
import { build } from 'esbuild';

const rootDir = process.cwd();

await build({
  entryPoints: [path.resolve(rootDir, 'server/vercelJoin.ts')],
  outfile: path.resolve(rootDir, 'api/join.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  legalComments: 'none',
  banner: {
    js: '// Generated from server/vercelJoin.ts via "npm run build:api" — do not edit directly.',
  },
});
