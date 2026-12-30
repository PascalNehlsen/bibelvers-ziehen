/**
 * Tests the live site after a deployment. No dependencies.
 * Usage: node scripts/smoke.mjs
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { connect } from 'node:tls';

import { fileFor, ORIGIN, SITE } from './site.mjs';

const PAGES = ['/', '/ziehen', '/ziehen/angst', '/vers/psalm-23-4', '/frage/leid', '/vers-2027', '/info', '/impressum', '/datenschutz'];
const DAY = 24 * 60 * 60 * 1000;
/** How long the CDN may take to serve the new files everywhere */
const PATIENCE = 3 * 60 * 1000;

const [script] = (await readdir(join(SITE, '_expo/static/js/web'))).filter((name) => name.endsWith('.js'));
const targets = [
  ...PAGES.map((path) => [path, fileFor(path)]),
  ...[`_expo/static/js/web/${script}`, 'vorschau/vers-2027.jpg', 'sitemap.xml', 'manifest.webmanifest'].map((file) => [`/${file}`, file]),
];

const get = (url) => fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(20_000) });

/** Undefined if the check passes, otherwise what is wrong */
async function wrongWith([path, file]) {
  const response = await get(ORIGIN + path);
  if (response.status !== 200) return `${path}: status ${response.status}`;
  if (response.headers.has('set-cookie')) return `${path}: sets a cookie`;
  const live = Buffer.from(await response.arrayBuffer());
  if (!live.equals(await readFile(join(SITE, file)))) return `${path}: differs from ${file} in this commit`;
}

async function check(test, ...args) {
  const start = Date.now();
  for (;;) {
    const problem = await test(...args).catch((error) => `${args}: ${error.cause?.message ?? error.message}`);
    if (!problem || Date.now() - start > PATIENCE) return problem;
    await sleep(5000);
  }
}

async function redirect() {
  const response = await get(`${ORIGIN.replace('https:', 'http:')}/info`);
  if (response.status !== 301 || response.headers.get('location') !== `${ORIGIN}/info`) return `http: status ${response.status}, location ${response.headers.get('location')}`;
}

async function missing() {
  const response = await get(`${ORIGIN}/does-not-exist`);
  if (response.status !== 404) return `/does-not-exist: status ${response.status}`;
  if ((await response.text()) !== (await readFile(join(SITE, '404.html'), 'utf8'))) return '/does-not-exist: not our own 404 page';
}

async function certificate() {
  const host = new URL(ORIGIN).host;
  const until = await new Promise((resolve, reject) => {
    const socket = connect({ host, port: 443, servername: host, timeout: 20_000 }, () => {
      resolve(new Date(socket.getPeerCertificate().valid_to));
      socket.end();
    });
    socket.on('error', reject).on('timeout', () => socket.destroy(new Error('timeout')));
  });
  const days = Math.floor((until - Date.now()) / DAY);
  if (days < 14) return `certificate: ${days} days left`;
}

const problems = (await Promise.all([...targets.map((target) => check(wrongWith, target)), check(redirect), check(missing), check(certificate)])).filter(Boolean);
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problems on ${ORIGIN}.`);
  process.exit(1);
}
console.log(`${ORIGIN} serves this commit: ${targets.length} files identical, HTTPS, 404 page and certificate fine.`);
