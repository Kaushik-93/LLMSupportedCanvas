#!/usr/bin/env node
/*
 * `npx sketchmind` — serves this package's static files and opens the app
 * in your default browser. No dependencies: just Node's http/fs, so it
 * works the moment npx has fetched the package, with nothing to install.
 *
 * Flags:
 *   --port <n>   listen on a specific port (default: first free port from 4600)
 *   --no-open    don't launch a browser automatically
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const ROOT = path.join(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function parseArgs(argv) {
  const opts = { port: null, open: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') opts.port = parseInt(argv[++i], 10);
    else if (argv[i] === '--no-open') opts.open = false;
    else if (argv[i] === '--help' || argv[i] === '-h') opts.help = true;
  }
  return opts;
}

function safeJoin(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const resolved = path.normalize(path.join(root, decoded));
  if (!resolved.startsWith(root)) return null; // path traversal guard
  return resolved;
}

function serve(root, port) {
  const server = http.createServer((req, res) => {
    let filePath = safeJoin(root, req.url === '/' ? '/index.html' : req.url);
    if (!filePath) { res.writeHead(400); res.end('Bad request'); return; }

    fs.stat(filePath, (err, stat) => {
      if (!err && stat.isDirectory()) filePath = path.join(filePath, 'index.html');
      fs.readFile(filePath, (err2, data) => {
        if (err2) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found: ' + req.url);
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function listen(root, preferredPort) {
  if (preferredPort) return { server: await serve(root, preferredPort), port: preferredPort };
  let port = 4600;
  for (let tries = 0; tries < 20; tries++, port++) {
    try {
      return { server: await serve(root, port), port };
    } catch (e) {
      if (e.code !== 'EADDRINUSE') throw e;
    }
  }
  throw new Error('Could not find a free port after 20 attempts.');
}

function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? 'open'
    : process.platform === 'win32' ? 'cmd'
    : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '""', url] : [url];
  execFile(cmd, args, () => { /* best-effort; ignore failures (no display, etc.) */ });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: sketchmind [--port <n>] [--no-open]\n\n' +
      'Serves the Sketchmind canvas from this package and opens it in your browser.');
    return;
  }
  const { port } = await listen(ROOT, opts.port);
  const url = `http://127.0.0.1:${port}/`;
  console.log(`Sketchmind is running at ${url}`);
  console.log('Press Ctrl+C to stop.');
  if (opts.open) openBrowser(url);
}

main().catch((err) => {
  console.error('Failed to start Sketchmind:', err.message);
  process.exit(1);
});
