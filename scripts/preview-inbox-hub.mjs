/** Standalone local review of the same component used by /demo/inbox-hub.
 * Run: node scripts/preview-inbox-hub.mjs
 * Mailbox setup opens the authenticated app (ASPIRE_APP_URL, default localhost:5000).
 */
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const homePort = Number(process.env.ASPIRE_HOME_PORT || 4174);
const homeHref = process.env.ASPIRE_HOME_URL || `http://127.0.0.1:${homePort}/`;
const appHref = process.env.ASPIRE_APP_URL || process.env.ASPIRE_HOME_URL || 'http://localhost:5000';
const setupHref = new URL('/inbox/setup', appHref).href;
const helpHref = new URL('/more/help', appHref).href;
const appBuild = path.join(root, 'dist');
const result = await build({
  stdin: {
    contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import InboxHubPreview from './components/inbox-hub/InboxHubPreview';
      import { InboxMemoryPage } from './components/inbox-hub/InboxMemoryPage';
      import EmailWorkspace from './components/email-canvas/EmailWorkspace';
      import OfficeMessagesWorkspace from './components/office-messages/OfficeMessagesWorkspace';
      const email = location.pathname === '/email' || location.pathname === '/demo/email';
      const office = location.pathname === '/office-messages' || location.pathname === '/demo/office-messages';
      const memory = location.pathname === '/inbox/memory';
      const links = ${JSON.stringify({ homeHref, setupHref, helpHref, overviewHref: '/', emailHref: '/email', officeHref: '/office-messages' })};
      createRoot(document.getElementById('root')).render(
        office ? <OfficeMessagesWorkspace {...links} hubHref="/"/>
          : email ? <EmailWorkspace {...links} hubHref="/"/>
          : memory ? <InboxMemoryPage {...links}/>
          : <InboxHubPreview {...links}/>
      );
    `,
    resolveDir: root,
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  platform: 'browser',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"development"' },
});
const bundle = result.outputFiles[0].contents;
const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Aspire · Inbox Hub Layout</title><style>html,body{margin:0;background:#0a0a0b}button,input,textarea{font:inherit}</style></head><body><div id="root"></div><script src="/preview.js"></script></body></html>';
createServer((request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  if (pathname === '/preview.js') {
    response.setHeader('Cache-Control', 'no-store');
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(bundle);
  } else if (/^\/email-documents\/[a-zA-Z0-9-]+\.(pdf|jpg)$/.test(pathname) || /^\/vendor\/pdfjs\/pdf(\.worker)?\.min\.mjs$/.test(pathname)) {
    const filename = path.join(root, 'public', pathname.slice(1));
    try {
      const { size } = statSync(filename);
      response.writeHead(200, { 'Content-Type': pathname.endsWith('.pdf') ? 'application/pdf' : pathname.endsWith('.jpg') ? 'image/jpeg' : 'text/javascript; charset=utf-8', 'Content-Length': size });
      createReadStream(filename).pipe(response);
    } catch { response.writeHead(404); response.end('Document not found'); }
  } else if (/^\/(inbox-hub|images\/staff)\/[a-zA-Z0-9-]+\.(png|webp)$/.test(pathname)) {
    const filename = path.join(root, 'public', pathname.slice(1));
    try {
      const { size } = statSync(filename);
      response.writeHead(200, { 'Content-Type': pathname.endsWith('.webp') ? 'image/webp' : 'image/png', 'Content-Length': size });
      createReadStream(filename).pipe(response);
    } catch {
      response.writeHead(404);
      response.end('Asset not found');
    }
  } else if (pathname === '/eli-orb.mp4') {
    const filename = path.join(root, 'public', 'eli-orb.mp4');
    const { size } = statSync(filename);
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : size - 1, size - 1);
      if (start > end || start >= size) {
        response.writeHead(416, { 'Content-Range': `bytes */${size}` });
        response.end();
        return;
      }
      response.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' });
      createReadStream(filename, { start, end }).pipe(response);
    } else {
      response.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size, 'Accept-Ranges': 'bytes' });
      createReadStream(filename).pipe(response);
    }
  } else if (pathname === '/' || pathname === '/demo/inbox-hub' || pathname === '/email' || pathname === '/demo/email' || pathname === '/office-messages' || pathname === '/demo/office-messages' || pathname === '/inbox/memory') {
    response.setHeader('Cache-Control', 'no-store');
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const title = pathname === '/inbox/memory' ? 'Inbox Memory' : pathname.endsWith('/office-messages') ? 'Office Messages' : pathname.endsWith('/email') ? 'Email Canvas' : 'Inbox Hub Layout';
    response.end(html.replace('Inbox Hub Layout', title));
  } else {
    response.writeHead(404);
    response.end('Not found');
  }
}).listen(4173, '127.0.0.1', () => console.log('Inbox Hub layout preview: http://127.0.0.1:4173'));

// Serve the existing Aspire build with its normal app authentication and routing.
// Keep it on its own origin so its routes and assets do not collide with the preview.
if (!process.env.ASPIRE_HOME_URL && existsSync(path.join(appBuild, 'index.html'))) {
  const contentTypes = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.mp4':'video/mp4', '.mp3':'audio/mpeg', '.woff':'font/woff', '.woff2':'font/woff2', '.ttf':'font/ttf' };
  createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, homeHref).pathname); }
    catch { response.writeHead(400); response.end('Invalid path'); return; }
    let filename = path.resolve(appBuild, `.${pathname}`);
    if (filename !== appBuild && !filename.startsWith(appBuild + path.sep)) { response.writeHead(403); response.end('Invalid path'); return; }
    if (!path.extname(filename)) filename = path.join(appBuild, 'index.html');
    try {
      const stats = statSync(filename);
      if (!stats.isFile()) throw new Error('Not a file');
      response.writeHead(200, { 'Content-Type':contentTypes[path.extname(filename).toLowerCase()] || 'application/octet-stream', 'Content-Length':stats.size });
      if (request.method === 'HEAD') { response.end(); return; }
      createReadStream(filename).pipe(response);
    } catch { response.writeHead(404); response.end('Not found'); }
  }).listen(homePort, '127.0.0.1', () => console.log(`Aspire home (existing local build): ${homeHref}`));
}
