/**
 * Builds two things:
 *
 * - dist/, for npm: index.js, our own code as it is, which imports Tiptap; and wysiwriter.css.
 * - script/, for a page without a build tool: wysiwriter.js, one compressed file with Tiptap in it; wysiwriter.css; and the
 *   licences of the open source software inside. It goes with each release on GitHub.
 */
import { build, transform } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PACKAGE = join(here, 'dist');
const SCRIPT = join(here, 'script');
const LINE = `${'-'.repeat(80)}\n`;
const OURS = '/*! WYSIwriter by JSpell, MIT license */';
/** Goes with the code wherever it is copied */
const BANNER = '/*! WYSIwriter by JSpell, MIT license. Includes Tiptap, ProseMirror, linkify and marked: https://wysiwriter.com/wysiwriter/wysiwriter-licenses.txt */';
/** The styles inside the editor, without the comments, which are for readers of style.css */
const plainCss = {
  name: 'plain-css',
  setup: ({ onLoad }) => onLoad({ filter: /\.css$/ }, async ({ path }) => ({ contents: (await transform(readFileSync(path, 'utf8'), { loader: 'css', minify: true })).code, loader: 'text' })),
};
const SHARED = {
  absWorkingDir: here, bundle: true, charset: 'ascii', entryPoints: ['src/editor.ts'], legalComments: 'none',
  metafile: true, plugins: [plainCss], target: 'es2022',
};

/** A text that several packages share is there once, under all of their copyright lines, which is what MIT asks for */
function notices(metafile) {
  const groups = new Map();
  for (const [path, { bytesInOutput }] of Object.values(metafile.outputs).flatMap(({ inputs }) => Object.entries(inputs))) {
    const [folder, name] = /^.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path) ?? [];
    if (!folder || !bytesInOutput) continue;
    const from = join(here, folder);
    const { version, license } = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'));
    const file = readdirSync(from).find((f) => /^licen[cs]e/i.test(f));
    if (!file) throw new Error(`${name}: no licence file`);
    const whole = readFileSync(join(from, file), 'utf8').trim();
    // One plain MIT licence, or a file with more in it, which stays as it is
    const lines = whole.split('\n');
    const copyrights = lines.filter((line) => /^copyright/i.test(line));
    const plain = license === 'MIT' && copyrights.length === 1 && !whole.includes('#');
    const text = plain ? lines.filter((line) => !/^(copyright|(the )?mit license)/i.test(line)).join('\n').trim() : whole;
    const key = plain ? text.replace(/\s+/g, ' ') : name;
    if (!groups.has(key)) groups.set(key, { license, text, owners: new Map() });
    const { owners } = groups.get(key);
    const owner = plain ? copyrights[0].trim() : '';
    // Tiptap's packages come out together, with one version
    const label = `${name.startsWith('@') ? `${name.split('/')[0]}/*` : name} ${version}`;
    owners.set(owner, (owners.get(owner) ?? new Set()).add(label));
  }
  return [...groups.values()].map(({ license, text, owners }) => `${license} license\n\n${[...owners].map(([owner, names]) => [[...names].sort().join(', '), owner].filter(Boolean).join('\n')).join('\n\n')}\n\n${text}\n`).join(`\n${LINE}\n`);
}

if (!existsSync(join(here, 'node_modules'))) throw new Error('first: npm ci');
for (const folder of [PACKAGE, SCRIPT]) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder);
  copyFileSync(join(here, 'src/style.css'), join(folder, 'wysiwriter.css'));
}
await build({ ...SHARED, banner: { js: OURS }, format: 'esm', outfile: 'dist/index.js', packages: 'external' });
const { metafile } = await build({ ...SHARED, banner: { js: BANNER }, format: 'iife', globalName: 'WysiWriter', minify: true, outfile: 'script/wysiwriter.js' });
writeFileSync(join(SCRIPT, 'wysiwriter-licenses.txt'), `WYSIwriter: the open source software in it\n\n${notices(metafile)}`);
// Sites import it where there is no page too (Next.js and others render on a server): fails the build if that breaks
