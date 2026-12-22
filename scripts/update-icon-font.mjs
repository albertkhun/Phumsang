#!/usr/bin/env node
// Rebuilds each app's Material Symbols font so it holds only the icons the
// app uses (about 10 KB instead of 2.4 MB for the full font).
//
// Run it after adding a new icon name anywhere in guest/, owner/ or admin/:
//   node scripts/update-icon-font.mjs
// An icon that is missing from the font shows as its name in plain text.
//
// It scans every string literal and JSX text node in each app's src/ and
// keeps the ones that are real Material Symbols names, then downloads that
// subset from Google Fonts into src/assets/fonts/material-symbols.woff2.

import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODEPOINTS_URL =
  'https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints';
// Google serves woff2 only to browsers it recognises.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// Axes must match each app's `font-variation-settings` in src/index.css.
// Guest uses FILL 0 and 1 (the `.filled` class); owner and admin use FILL 0 only.
const APPS = {
  guest: 'FILL,GRAD,opsz,wght@0..1,0,24,400',
  owner: 'FILL,GRAD,opsz,wght@0,0,20,400',
  admin: 'FILL,GRAD,opsz,wght@0,0,20,400',
};

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules') return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const fetchOk = async (url, as) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url.slice(0, 120)}`);
  return as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res.text();
};

const known = new Set(
  (await fetchOk(CODEPOINTS_URL)).split('\n').map((line) => line.split(' ')[0]).filter(Boolean)
);

for (const [app, axes] of Object.entries(APPS)) {
  const files = walk(join(ROOT, app, 'src')).filter((f) => ['.js', '.jsx', '.css'].includes(extname(f)));
  const used = new Set();
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const tokens = [
      ...text.matchAll(/['"`]([a-z0-9_]{2,40})['"`]/g),
      ...text.matchAll(/>\s*([a-z0-9_]{2,40})\s*</g),
    ].map((m) => m[1]);
    tokens.filter((t) => known.has(t)).forEach((t) => used.add(t));
  }
  const names = [...used].sort();

  const css = await fetchOk(
    `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:${axes}&icon_names=${names.join(',')}&display=block`
  );
  const fontUrl = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!fontUrl) throw new Error(`No font URL in the Google Fonts response for ${app}.`);
  const font = await fetchOk(fontUrl, 'buffer');

  const out = join(ROOT, app, 'src', 'assets', 'fonts', 'material-symbols.woff2');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, font);
  console.log(`${app}: ${names.length} icons, ${(font.length / 1024).toFixed(1)} KB`);
}
