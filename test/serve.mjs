/** Serves the editor on this computer only. `node test/serve.mjs` opens a page to try it on: http://127.0.0.1:8090/ */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8090;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
/** Pages under /strict/ get the security policy of a careful site: no inline styles or scripts */
const STRICT = "default-src 'self'";

export const serve = (port = 0) => new Promise((resolve) => {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path === '/favicon.ico') return response.writeHead(204).end();
    const file = normalize(join(root, path === '/' ? 'test/page.html' : path.replace(/^\/strict\//, '/test/')));
    try {
      if (!file.startsWith(root + sep)) throw new Error('outside the folder');
      const body = await readFile(file);
      response.setHeader('content-type', TYPES[extname(file)] ?? 'text/plain; charset=utf-8');
      if (path.startsWith('/strict/')) response.setHeader('content-security-policy', STRICT);
      response.end(body);
    } catch {
      response.statusCode = 404;
      response.end();
    }
  }).listen(port, '127.0.0.1', () => resolve(server));
});

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await serve(PORT);
  console.log(`http://127.0.0.1:${server.address().port}/`);
}
