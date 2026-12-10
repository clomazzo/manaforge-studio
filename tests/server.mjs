// Server statico minimo per i test (e per provare l'app in locale): node tests/server.mjs
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join, normalize, relative, resolve, isAbsolute} from 'node:path';
const root = resolve(new URL('..', import.meta.url).pathname);
const port = Number(process.env.PORT || 4173);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.css':'text/css'};
http.createServer(async (req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(root, p)), rel = relative(root, file);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) { res.writeHead(403).end(); return; }
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache'}); res.end(data); }
  catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`ManaForge Studio su http://127.0.0.1:${port}/`));
