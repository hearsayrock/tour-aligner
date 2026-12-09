const { spawn, spawnSync } = require('node:child_process');
const { networkInterfaces } = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { parseProjectEnv } = require('@expo/env');

const mobile = path.dirname(require.resolve('../package.json'));
const root = path.resolve(mobile, '../..');
const children = new Set();

// Preserve Expo's interactive terminal. On Windows a Next dev server also
// owns a worker process, so stopping just the CLI can leave the API listening.
process.on('exit', () => {
  for (const child of children) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    } else {
      child.kill('SIGTERM');
    }
  }
});
process.once('SIGINT', () => process.exit(130));
process.once('SIGTERM', () => process.exit(143));

function launch(cli, args, cwd) {
  const child = spawn(process.execPath, [require.resolve(cli, { paths: [cwd] }), ...args], {
    cwd, stdio: 'inherit',
  });
  children.add(child);
  child.once('error', error => { console.error(error.message); process.exit(1); });
  child.once('exit', (code, signal) => {
    children.delete(child);
    process.exit(code ?? (signal === 'SIGINT' ? 130 : 1));
  });
}

async function apiReady(origin) {
  let response;
  try {
    response = await fetch(new URL('/api/mobile/v1/bootstrap', origin), {
      redirect: 'manual', signal: AbortSignal.timeout(15000),
    });
  } catch { return false; }
  // This endpoint verifies the staging project before it asks for a token.
  if (response.status === 401 && typeof (await response.json().catch(() => null))?.error === 'string') return true;
  throw new Error(`The mobile bootstrap at ${origin.origin} returned HTTP ${response.status}. Check the staging API URL and web environment.`);
}

async function start() {
  const { env } = parseProjectEnv(mobile, { mode: 'development' });
  const configured = process.env.EXPO_PUBLIC_MOBILE_API_URL ?? env.EXPO_PUBLIC_MOBILE_API_URL;
  if (!configured) throw new Error('Set EXPO_PUBLIC_MOBILE_API_URL in apps/mobile/.env.local to the staging API origin.');
  const origin = new URL(configured);
  const privateLan = origin.protocol === 'http:' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin.hostname)
    && /^\d+\.\d+\.\d+\.\d+$/.test(origin.hostname);
  if ((!privateLan && origin.protocol !== 'https:') || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Use a private LAN IPv4 HTTP origin or an HTTPS origin for EXPO_PUBLIC_MOBILE_API_URL.');
  }
  if (!await apiReady(origin)) {
    const local = Object.values(networkInterfaces()).flat().some(address => address?.address === origin.hostname);
    if (!privateLan || !local) throw new Error(`Cannot reach ${origin.origin}. Check EXPO_PUBLIC_MOBILE_API_URL in apps/mobile/.env.local.`);
    console.log(`Starting the local staging API at ${origin.origin}…`);
    launch('next/dist/bin/next', ['dev', '--hostname', origin.hostname, '--port', origin.port || '80'], root);
    const deadline = Date.now() + 90000;
    while (!await apiReady(origin)) {
      if (Date.now() > deadline) throw new Error('The local staging API did not become ready. Check the Next.js output above.');
      await delay(500);
    }
  }
  console.log(`Staging API ready at ${origin.origin}. Starting Expo Go…`);
  launch('expo/bin/cli', ['start', '--go', ...process.argv.slice(2)], mobile);
}

start().catch(error => { console.error(error.message); process.exit(1); });
