import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const routes = new Map([
  ['/', ['demo/index.html', 'text/html; charset=utf-8']],
  ['/fixture.mjs', ['demo/fixture.mjs', 'text/javascript; charset=utf-8']],
  ['/baseline.json', ['fixtures/baseline.json', 'application/json']],
]);

type Capture = { status?: string; message?: string };

async function main() {
  const [browser, variant, ...rest] = process.argv.slice(2);
  if (!browser || (variant && variant !== '--regression') || rest.length) {
    throw new Error('Usage: npm run capture -- <chromium-executable-path> [--regression]');
  }
  const executable = resolve(browser);
  await access(executable);
  const context = resolve(root);
  const profile = resolve(await mkdtemp(join(context, '.browser-')));
  if (dirname(profile) !== context || !basename(profile).startsWith('.browser-')) {
    throw new Error('Browser profile must be inside the project');
  }

  // The fixture reports when its asynchronous native calls have actually returned.
  const runId = randomUUID();
  const observedRequests = new Set<string>();
  let publish: (value: Capture) => void = () => {};
  const captured = new Promise<Capture>(resolve => { publish = resolve; });
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (req.method === 'POST' && url.pathname === '/result' && url.searchParams.get('id') === runId) {
        observedRequests.add('POST /result');
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 128_000) {
            res.writeHead(413).end();
            return;
          }
        }
        const capture: Capture = JSON.parse(body);
        res.writeHead(204).end();
        publish(capture);
        return;
      }
      const resource = routes.get(url.pathname);
      if (req.method !== 'GET' || !resource) {
        res.writeHead(404).end();
        return;
      }
      const [file, type] = resource;
      observedRequests.add('GET ' + url.pathname);
      const body = await readFile(join(root, file));
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(500).end();
    }
  });

  let child: ChildProcess | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed: Promise<void> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Local fixture could not be started');
    const url = new URL('http://127.0.0.1:' + address.port);
    url.searchParams.set('id', runId);
    if (variant) url.searchParams.set('regression', '1');

    child = spawn(executable, [
      ...(process.env.WEBMCP_CAPTURE_HEADED === '1' ? [] : ['--headless']),
      '--disable-background-networking', '--no-first-run', '--no-proxy-server',
      '--no-default-browser-check', '--enable-features=WebMCP,WebMCPTesting',
      '--enable-logging=stderr',
      '--user-data-dir=' + profile, url.href,
    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    const browserProcess = child;
    let browserLog = '';
    browserProcess.stderr?.setEncoding('utf8');
    browserProcess.stderr?.on('data', chunk => {
      browserLog = (browserLog + chunk).slice(-8_000);
    });
    closed = new Promise<void>(resolve => browserProcess.once('close', () => resolve()));
    const exited = new Promise<never>((_, reject) => {
      browserProcess.once('error', reject);
      browserProcess.once('exit', (code, signal) => reject(
        new Error('Chromium exited before the fixture completed (' + (code ?? signal) + ')'),
      ));
    });
    const timedOut = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Timed out waiting for the native browser fixture')), 20_000);
    });
    const capture = await Promise.race([captured, exited, timedOut]).catch((error: Error) => {
      const requests = [...observedRequests].join(', ') || 'none';
      const details = browserLog.trim() ? '\nBrowser stderr:\n' + browserLog.trim() : '';
      throw new Error(error.message + '\nFixture requests: ' + requests + details, { cause: error });
    });
    if (capture.status !== 'ok') throw new Error(capture.message ?? 'Invalid capture from the browser fixture');
    process.stdout.write(JSON.stringify(capture, null, 2) + '\n');
  } finally {
    clearTimeout(timer);
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
    if (closed) await closed;
    if (server.listening) {
      await new Promise<void>(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    }
    try {
      await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
    } catch {
      console.error('The isolated browser profile is still in use: ' + profile);
    }
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
});
