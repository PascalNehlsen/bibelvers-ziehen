/**
 * Checks the build in site/ before it ships. No dependencies.
 * Usage: node scripts/verify.mjs
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

import { fileFor, ORIGIN, SITE } from './site.mjs';

/** Everything else does not belong on the site, source maps included. */
const FILE_TYPES = new Set(['.css', '.html', '.ico', '.jpg', '.js', '.json', '.png', '.ttf', '.txt', '.webmanifest', '.webp', '.xml']);

/** Must exist, but stay out of search results and the sitemap. */
const UNLISTED = ['/impressum', '/datenschutz', '/gemerkt'];

/** In bytes. WhatsApp ignores preview pictures above 300 KB. */
const BUDGET = { script: 480_000, page: 50_000, preview: 300_000, site: 30_000_000 };

const problems = [];
const files = new Map();
for (const entry of await readdir(SITE, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  files.set(relative(SITE, file).replaceAll('\\', '/'), (await stat(file)).size);
}

const read = (file) => readFile(join(SITE, file));
const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]?.replaceAll('&amp;', '&');
const exists = (path) => files.has(decodeURIComponent(path.slice(1))) || files.has(fileFor(decodeURIComponent(path)));

/** Pages the site promises to have */
const sitemap = files.has('sitemap.xml') ? [...(await read('sitemap.xml')).toString().matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url) : [];
if (!sitemap.length) problems.push('sitemap.xml: missing or empty');
for (const url of sitemap) if (!url.startsWith(`${ORIGIN}/`)) problems.push(`sitemap.xml: ${url} is not on ${ORIGIN}`);
const listed = sitemap.map((url) => new URL(url).pathname);

for (const path of [...listed, ...UNLISTED]) {
  const file = fileFor(path);
  if (!files.has(file)) {
    problems.push(`${path}: page is missing`);
    continue;
  }
  const html = (await read(file)).toString();
  const tags = html.match(/<(?:link|meta)\b[^>]*>/g) ?? [];
  const meta = (name) => tags.filter((tag) => [attribute(tag, 'name'), attribute(tag, 'property')].includes(name)).map((tag) => attribute(tag, 'content'));
  const exactlyOne = (what, found, wanted) => {
    if (found.length !== 1 || !found[0] || (wanted && found[0] !== wanted)) problems.push(`${path}: expected one ${what}${wanted ? ` "${wanted}"` : ''}, found ${JSON.stringify(found)}`);
  };

  exactlyOne('title', [...html.matchAll(/<title[^>]*>([^<]*)<\/title>/g)].map(([, title]) => title));
  exactlyOne('canonical', tags.filter((tag) => attribute(tag, 'rel') === 'canonical').map((tag) => attribute(tag, 'href')), ORIGIN + path);
  exactlyOne('og:url', meta('og:url'), ORIGIN + path);
  exactlyOne('og:image', meta('og:image'));
  if (listed.includes(path)) exactlyOne('description', meta('description'));
  if (meta('robots').join().includes('noindex') === listed.includes(path)) problems.push(`${path}: noindex and sitemap contradict each other`);

  for (const url of meta('og:image')) {
    const size = files.get(url?.replace(`${ORIGIN}/`, ''));
    if (!size) problems.push(`${path}: preview picture ${url} is missing`);
    else if (size > BUDGET.preview) problems.push(`${path}: preview picture has ${size} bytes, the budget is ${BUDGET.preview}`);
  }
}

for (const [file, size] of files) {
  const type = extname(file);
  if (!FILE_TYPES.has(type)) problems.push(`${file}: unexpected file type`);
  if (type === '.js') {
    const packed = gzipSync(await read(file)).length;
    if (packed > BUDGET.script) problems.push(`${file}: ${packed} bytes gzipped, the budget is ${BUDGET.script}`);
  }
  if (type !== '.html') continue;

  if (size > BUDGET.page) problems.push(`${file}: ${size} bytes, the budget is ${BUDGET.page}`);
  for (const tag of (await read(file)).toString().match(/<[a-z][^>]*\s(?:href|src)="[^"]*"[^>]*>/g) ?? []) {
    const url = new URL(attribute(tag, 'href') ?? attribute(tag, 'src'), `${ORIGIN}/`);
    if (url.origin === ORIGIN) {
      if (!exists(url.pathname)) problems.push(`${file}: ${url.pathname} does not exist`);
    } else if (!tag.startsWith('<a ')) {
      // Visitors may follow a link to another host. The page itself never contacts one.
      problems.push(`${file}: loads ${url.href} from another host`);
    }
  }
}

const total = [...files.values()].reduce((sum, size) => sum + size, 0);
if (total > BUDGET.site) problems.push(`site: ${total} bytes, the budget is ${BUDGET.site}`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problems, not shipping this.`);
  process.exit(1);
}
console.log(`${listed.length + UNLISTED.length} pages and ${files.size} files checked, ${(total / 1e6).toFixed(1)} MB, no problems.`);
