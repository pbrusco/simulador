import { spawn } from 'child_process';
import http from 'http';
import fs from 'fs';
import path from 'path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ROOT = process.cwd();
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.mjs':  'application/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.sf3':  'application/octet-stream',
    '.svg':  'image/svg+xml'
};

// 1. Ephemeral local HTTP server
const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const filePath = path.join(ROOT, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(filePath).pipe(res);
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const debugPort = 9222 + Math.floor(Math.random() * 500);

// 2. Launch headless Chrome with CDP
const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    `--remote-debugging-port=${debugPort}`,
    '--no-first-run',
    '--no-default-browser-check',
    `http://127.0.0.1:${port}/`
], { stdio: 'ignore' });

async function getWsUrl() {
    for (let i = 0; i < 40; i++) {
        try {
            const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
            const targets = await res.json();
            const page = targets.find(t => t.type === 'page' && t.url.includes(`127.0.0.1:${port}`));
            if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
        } catch {}
        await new Promise(r => setTimeout(r, 150));
    }
    throw new Error('Could not connect to Chrome CDP');
}

let ws;
try {
    const wsUrl = await getWsUrl();
    ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let msgId = 1;
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        const id = msgId++;
        const onMsg = (ev) => {
            const data = JSON.parse(ev.data);
            if (data.id === id) {
                ws.removeEventListener('message', onMsg);
                if (data.error) reject(new Error(data.error.message));
                else resolve(data.result);
            }
        };
        ws.addEventListener('message', onMsg);
        ws.send(JSON.stringify({ id, method, params }));
    });

    // Wait for window.auditAllChords to be ready
    let ready = false;
    for (let i = 0; i < 40; i++) {
        const r = await send('Runtime.evaluate', { expression: 'typeof window.auditAllChords === "function"', returnByValue: true });
        if (r?.result?.value === true) { ready = true; break; }
        await new Promise(r => setTimeout(r, 200));
    }
    if (!ready) throw new Error('App did not initialize auditAllChords in time');

    const evalRes = await send('Runtime.evaluate', {
        expression: 'JSON.stringify(window.auditAllChords())',
        returnByValue: true
    });
    const report = JSON.parse(evalRes.result.value);

    console.log(`\n=== 3D COLLISION AUDIT (ALL ${report.total} CHORDS) ===`);
    console.log(`Passed: ${report.total - report.failedCount} / ${report.total}`);
    console.log(`Failed: ${report.failedCount}`);
    if (report.sample.length > 0) {
        console.log('\nSample violations:');
        report.sample.forEach(item => {
            console.log(`  ❌ ${item.chord}: ${item.violations.join(' | ')}`);
        });
    }
    process.exitCode = report.failedCount > 0 ? 1 : 0;
} finally {
    if (ws) ws.close();
    chrome.kill('SIGTERM');
    server.close();
}
