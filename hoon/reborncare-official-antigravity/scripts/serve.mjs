import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookupProductByModelName } from '../../../api/lookup-product.js';
import { handleChat } from '../../../server/chat.mjs';
import { handleLead } from '../../../server/lead.mjs';
import { draftFaqFromNote } from '../../../api/kb-draft.js';

const root = path.resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const server = http.createServer(async (req, res) => {
  let pathname;
  let reqUrl;
  try {
    reqUrl = new URL(req.url, `http://127.0.0.1:${port}`);
    pathname = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  if (pathname === '/api/kb-draft' && req.method === 'POST') {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      const out = await draftFaqFromNote(parsed?.note, process.env, fetch);
      res.writeHead(out.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(out.body));
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'invalid_json' }));
    }
    return;
  }

  if (pathname === '/api/chat' || pathname === '/api/consultations') {
    try {
      const chunks = [];
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        for await (const chunk of req) chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers || {})) {
        if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
      }
      const host = req.headers.host || `127.0.0.1:${port}`;
      const webReq = new Request(`http://${host}${req.url}`, {
        method: req.method,
        headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
      });
      const webRes = pathname === '/api/chat'
        ? await handleChat(webReq, process.env, fetch, req.socket?.remoteAddress || 'local')
        : await handleLead(webReq, process.env, fetch, req.socket?.remoteAddress || 'local');
      res.statusCode = webRes.status;
      webRes.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await webRes.arrayBuffer()));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message || 'server_error' }));
    }
    return;
  }

  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  if (pathname === '/api/lookup-product') {
    try {
      const data = await lookupProductByModelName(
        reqUrl.searchParams.get('model') || '',
        reqUrl.searchParams.get('source') || 'lge'
      );
      const body = JSON.stringify(data);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(body);
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message || '제품 조회 실패' }));
    }
    return;
  }

  // Strip optional /s suffix (partner-sharing routes without top switcher) for route matching
  const routePath = pathname.replace(/\/s\/?$/i, '') || '/';

  // Clean route rewrites for Gateway, Admin Console, Membership Products & Cloned Landing Pages
  if (routePath === '/care' || routePath === '/care/' || routePath === '/membership' || routePath === '/membership/') {
    pathname = '/membership.html';
  } else if (routePath === '/smartcare' || routePath === '/smartcare/') {
    pathname = '/smartcare.html';
  } else if (routePath === '/smartcare60' || routePath === '/smartcare60/') {
    pathname = '/smartcare60/index.html';
  } else if (routePath === '/hyodo' || routePath === '/hyodo/') {
    pathname = '/hyodo/index.html';
  } else if (routePath === '/care-152' || routePath === '/care-152/') {
    pathname = '/care-152/index.html';
  } else if (routePath === '/care-chat' || routePath === '/care-chat/') {
    pathname = '/care-chat/index.html';
  } else if (routePath === '/admin' || routePath === '/admin/') {
    pathname = '/admin.html';
  } else if (routePath === '/partner' || routePath === '/partner/') {
    pathname = '/partner.html';
  } else if (/^\/(?:lp\/)?lifecare\/?$/i.test(routePath)) {
    pathname = '/membership-lifecare.html';
  } else if (/^\/(?:lp\/)?care-plus\/?$/i.test(routePath)) {
    pathname = '/membership-careplus.html';
  } else if (/^\/(?:l|lp)\/[^/]+\/?$/i.test(routePath)) {
    pathname = '/membership.html';
  }

  let target = path.resolve(root, '.' + pathname);
  if ((target !== root && !target.startsWith(root + path.sep)) || pathname.includes('\0')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  try {
    if ((await stat(target)).isDirectory()) target = path.join(target, 'index.html');
    const data = await readFile(target);
    res.writeHead(200, {
      'Content-Type': mime[path.extname(target)] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${port} is in use. Set PORT to another number.`
      : error.message
  );
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`LivOn Care 공식홈: http://127.0.0.1:${port}/`);
  console.log(`LivOn Care 어드민: http://127.0.0.1:${port}/admin.html`);
  console.log(`PC·모바일 미리보기: http://127.0.0.1:${port}/preview.html`);
});
