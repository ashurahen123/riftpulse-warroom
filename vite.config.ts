import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localGridCorpusPlugin(): Plugin {
  return {
    name: 'local-grid-corpus-middleware',
    configureServer(server) {
      server.middlewares.use('/api/local-grid-corpus', (_req, res) => {
        const cachePath = path.resolve(process.cwd(), '.cache', 'grid_lol_full.json');
        if (fs.existsSync(cachePath)) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          fs.createReadStream(cachePath).pipe(res);
          return;
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Local .cache/grid_lol_full.json not generated yet' }));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localGridCorpusPlugin()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
