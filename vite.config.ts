import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleJoinRequest, type JoinEnv } from './server/joinHandler.ts';

function studioApiPlugin(): Plugin {
  let rootDir = process.cwd();
  let modeName = 'development';

  const readServerEnv = (): JoinEnv => {
    const loaded = loadEnv(modeName, rootDir, '');
    return {
      NODE_ENV: process.env.NODE_ENV || modeName,
      AIRTABLE_ACCESS_TOKEN: loaded.AIRTABLE_ACCESS_TOKEN || process.env.AIRTABLE_ACCESS_TOKEN,
      AIRTABLE_BASE_ID: loaded.AIRTABLE_BASE_ID || process.env.AIRTABLE_BASE_ID,
      AIRTABLE_PEOPLE_TABLE: loaded.AIRTABLE_PEOPLE_TABLE || process.env.AIRTABLE_PEOPLE_TABLE,
      AIRTABLE_ACTIVITIES_TABLE:
        loaded.AIRTABLE_ACTIVITIES_TABLE || process.env.AIRTABLE_ACTIVITIES_TABLE,
    };
  };

  const attachMiddleware = (
    middlewares: { use: (route: string, fn: (req: never, res: never) => void) => void },
  ) => {
    middlewares.use('/api/join', (req, res) => {
      void handleJoinRequest(req, res, { env: readServerEnv() });
    });
  };

  return {
    name: 'studio-api-middleware',
    configResolved(config) {
      rootDir = config.root;
      modeName = config.mode;
    },
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), studioApiPlugin()],
});
