import { join } from 'node:path';

export const ORIGIN = 'https://bibelvers.software-mit-pascal.de';
export const SITE = join(import.meta.dirname, '../site');

/** GitHub Pages serves /info from info.html and / from index.html. */
export const fileFor = (path) => (path === '/' ? 'index.html' : `${path.slice(1)}.html`);
