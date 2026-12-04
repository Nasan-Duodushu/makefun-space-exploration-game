// A tiny static file server for local play-testing of the game.
// Serves this directory on http://localhost:8080, no dependencies.
// Run: node serve.ts   (Node 22 runs .ts files directly.)

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.md': 'text/plain; charset=utf-8',
};

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
    let file = normalize(join(here, path));
    if (!file.startsWith(resolve(here))) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    if (file.endsWith('/')) file = join(file, 'game', 'index.html');
    const info = await stat(file);
    if (info.isDirectory()) file = join(file, 'index.html');
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

const port = Number(process.env.PORT || 8080);
server.listen(port, () => {
  console.log(`WRECKLIGHT serving http://localhost:${port}/  (game at /game/index.html)`);
});
