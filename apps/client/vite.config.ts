import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// The village map is its own app (apps/village, built to one HTML file). The map picker links to /village/,
// so the dev server and the production build both serve that file from there.
const villageHtml = path.resolve(__dirname, '../village/dist/index.html');
function village(): Plugin {
  return {
    name: 'doggy-village',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!/^\/village\/?(\?.*)?$/.test(req.url ?? '')) return next();
        if (!fs.existsSync(villageHtml)) { res.statusCode = 404; res.end('Build the village first: pnpm --filter @dog/village build'); return; }
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.end(fs.readFileSync(villageHtml));
      });
    },
    closeBundle() {
      if (!fs.existsSync(villageHtml)) { console.warn('[doggy-village] apps/village/dist/index.html not found: the build has no /village/ page'); return; }
      const out = path.resolve(__dirname, 'dist/village');
      fs.mkdirSync(out, { recursive: true });
      fs.copyFileSync(villageHtml, path.join(out, 'index.html'));
    },
  };
}

export default defineConfig({
  plugins: [village()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:2567' } }, // accounts and saves live on the game server
});
