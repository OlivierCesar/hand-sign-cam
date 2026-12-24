// Shared test launcher: real Chrome, headless, on the GPU when there is one.
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const tries = [process.cwd() + '/x.js', path.resolve('../tools/x.js')]; let pw;
for (const t of tries) { try { pw = createRequire(t)('playwright-core'); break; } catch {} }
if (!pw) throw new Error('Run "npm install" first (playwright-core is needed for the tests).');
export const chromium = pw.chromium;
export const launch = (args = [], opt = {}) => chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', ...args], ...opt });
export const watch = page => { const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/^INFO/.test(m.text()) && errors.push(m.text())); return errors; };
export const serveFile = (page, url, file) => page.route(url, r => r.fulfill({ body: fs.readFileSync(file), contentType: file.endsWith('.json') ? 'application/json' : 'image/jpeg' }));
