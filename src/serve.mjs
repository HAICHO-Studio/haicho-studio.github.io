// Xem thử trên máy: npm start rồi mở http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.xml': 'application/xml', '.zip': 'application/zip' };
const root = resolve('dist');
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = resolve(join(root, p));
  try {
    if (!f.startsWith(root + sep)) throw 0;
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }).end(b);
  } catch { res.writeHead(404, { 'content-type': types['.html'] }).end(await readFile(join(root, '404.html'))); }
}).listen(4173, '127.0.0.1', () => console.log('http://localhost:4173'));
