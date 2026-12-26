// Take the four dossier screenshots at 1280x480 with the local Chromium.
// Serves game/ from this same process, screenshots each screen, then exits.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile); // async: the in-process server must keep answering
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const chrome = join(process.env.HOME,
  'workspace/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = join(here, 'game', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!existsSync(path)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
  res.end(readFileSync(path));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const shots = [
  ['1-arena-live-duel.png', '?shot=arena&step=12'],
  ['2-replay-seed-hash.png', '?shot=replay&playing=1&order=16'],
  ['3-leaderboard-round-robin.png', '?shot=leaderboard'],
  ['4-compare-versions-developer.png', '?shot=compare'],
];
for (const [name, query] of shots) {
  const cleanEnv = { ...process.env };
  for (const k of ['http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'all_proxy'])
    delete cleanEnv[k];
  await execFileAsync(chrome, ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--hide-scrollbars', '--no-proxy-server',
    '--force-device-scale-factor=1', '--window-size=1280,480', '--virtual-time-budget=4000',
    '--screenshot=' + join(here, 'screenshots', name),
    'http://127.0.0.1:' + port + '/index.html' + query],
    { stdio: 'pipe', timeout: 60000, env: cleanEnv });
  console.log('shot', name);
}
server.close();
