// Phone smoke test: serves dist/ and loads every page in headless Chrome as a phone (touch, DPR 3, mobile UA, 360 px wide).
// Fails on: horizontal overflow, console errors or uncaught exceptions, failed local requests, any request to another origin
// (the "nothing leaves your browser" claim), and tap targets smaller than --tap px. Needs a build (npm run build) and Chrome.
//   node scripts/phone-test.mjs [--width=360] [--tap=20] [--only=/tools/] [--jobs=4]   (CHROME=path to override the browser)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const WIDTH = +arg('width', 360), TAP = +arg('tap', 20), ONLY = arg('only', ''), JOBS = +arg('jobs', 4);
const DIST = 'dist', SHOTS = '.phone-shots';
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .find((p) => existsSync(p));
if (!existsSync(join(DIST, 'index.html'))) { console.error('No dist/. Run npm run build first.'); process.exit(2); }
if (!CHROME) { console.error('Chrome not found. Set CHROME=path.'); process.exit(2); }

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const pages = walk(DIST).filter((p) => p.endsWith('index.html')).map((p) => '/' + p.slice(DIST.length + 1, -'index.html'.length).split(sep).join('/'))
  .filter((u) => u.includes(ONLY)).sort();
// Pages that also get a screenshot to look at.
const shot = (u) => /^\/(de\/|ru\/)?(tools\/(pdf\/)?)?$/.test(u);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.gz': 'application/gzip', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer((q, r) => {
  let f = normalize(join(DIST, decodeURIComponent(q.url.split('?')[0])));
  if (!f.startsWith(DIST)) { r.writeHead(403).end(); return; }
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.writeHead(404).end('not found'); return; }
  r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const prof = mkdtempSync(join(tmpdir(), 'phoneprof-'));
// Resolver rule: every host except the local server fails to resolve, so a stray third-party load shows up as a failed request.
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--disable-gpu',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i++) {
  await new Promise((r) => setTimeout(r, 100));
  try { const [port, path] = readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').trim().split('\n'); wsUrl = `ws://127.0.0.1:${port}${path}`; } catch {}
}
if (!wsUrl) { console.error('Chrome did not start.'); chrome.kill(); process.exit(2); }
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0; const waiting = new Map(), listeners = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) { waiting.get(d.id)?.(d); waiting.delete(d.id); } else listeners.get(d.sessionId)?.(d);
};
const call = (method, params = {}, sessionId) => new Promise((ok, no) => {
  const id = ++n; waiting.set(id, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

// Runs inside the page. Returns overflow culprits and small tap targets.
const CHECK = `(() => {
  const root = document.documentElement, W = root.clientWidth;
  const sel = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const scrolls = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; };
  const out = { overflow: [], small: [] };
  if (root.scrollWidth > W + 1) {
    for (const e of document.body.querySelectorAll('*')) {
      const r = e.getBoundingClientRect();
      if (r.width && r.right > W + 1 && !scrolls(e) && getComputedStyle(e).position !== 'fixed') out.overflow.push(sel(e) + ' right=' + Math.round(r.right));
      if (out.overflow.length >= 4) break;
    }
    if (!out.overflow.length) out.overflow.push('document is ' + root.scrollWidth + 'px wide');
  }
  for (const e of document.querySelectorAll('button, input:not([type=hidden]), select, textarea, summary, [role=button]')) {
    let t = e; if (/^(checkbox|radio)$/.test(e.type) && e.closest('label')) t = e.closest('label');
    const cs = getComputedStyle(t), r = t.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2 || e.type === 'range' || cs.visibility === 'hidden' || e.disabled || t.closest('[hidden]')) continue;
    if (r.width < ${TAP} || r.height < ${TAP}) out.small.push(sel(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  return out;
})()`;

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
async function test(url) {
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => call(m, p, sessionId);
  const problems = [], statuses = new Map(); let loaded;
  const done = new Promise((r) => (loaded = r));
  listeners.set(sessionId, (d) => {
    const p = d.params;
    if (d.method === 'Page.loadEventFired') loaded();
    else if (d.method === 'Network.requestWillBeSent') { if (!p.request.url.startsWith(ORIGIN) && !/^(data|blob):/.test(p.request.url)) problems.push('external request ' + p.request.url.slice(0, 80)); }
    // favicon.ico: Chrome asks for it on its own, the pages declare their icons
    else if (d.method === 'Network.responseReceived') { if (p.response.status >= 400 && p.response.url.startsWith(ORIGIN) && !p.response.url.endsWith('/favicon.ico')) problems.push(`HTTP ${p.response.status} ${p.response.url.slice(ORIGIN.length)}`); }
    else if (d.method === 'Runtime.consoleAPICalled') { if (p.type === 'error') problems.push('console.error ' + p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 120)); }
    else if (d.method === 'Runtime.exceptionThrown') problems.push('exception ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).split('\n')[0].slice(0, 120));
  });
  try {
    await s('Network.enable'); await s('Runtime.enable'); await s('Page.enable');
    await s('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 780, deviceScaleFactor: 3, mobile: true });
    await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await s('Emulation.setUserAgentOverride', { userAgent: UA });
    await s('Page.navigate', { url: ORIGIN + url });
    await Promise.race([done, new Promise((r) => setTimeout(r, 15000))]);
    await new Promise((r) => setTimeout(r, 400)); // let deferred scripts run
    const { result } = await s('Runtime.evaluate', { expression: CHECK, returnByValue: true });
    const c = result.value;
    for (const o of c.overflow) problems.push('overflow ' + o);
    if (c.small.length) problems.push(`tap target < ${TAP}px (${c.small.length}): ` + c.small.slice(0, 4).join(', ') + (c.small.length > 4 ? ', ...' : ''));
    if (shot(url)) {
      mkdirSync(SHOTS, { recursive: true });
      const { data } = await s('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS, (url.replace(/\//g, '_').replace(/^_|_$/g, '') || 'home') + '.png'), Buffer.from(data, 'base64'));
    }
  } catch (e) { problems.push('test error ' + e.message); }
  listeners.delete(sessionId);
  await call('Target.closeTarget', { targetId }).catch(() => {});
  return problems;
}

const failed = []; let next = 0;
await Promise.all(Array.from({ length: Math.min(JOBS, pages.length) }, async () => {
  while (next < pages.length) {
    const u = pages[next++], p = await test(u);
    if (p.length) { failed.push(u); console.log(`FAIL ${u}\n${p.map((x) => '     ' + x).join('\n')}`); }
  }
}));
console.log(`\n${pages.length - failed.length}/${pages.length} pages ok at ${WIDTH}px, tap target min ${TAP}px.` + (existsSync(SHOTS) ? ` Screenshots in ${SHOTS}/` : ''));
ws.close(); chrome.kill(); server.close();
process.exit(failed.length ? 1 : 0);
