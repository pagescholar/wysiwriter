/**
 * Builds dist/: index.js (a module, for build tools), wysiwriter.js (a script, for a page without one), wysiwriter.css, and the
 * licences of the open source software inside the first two.
 */
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
const LINE = `${'-'.repeat(80)}\n`;
/** Goes with the code wherever it is copied */
const BANNER = '/*! WYSIwriter by JSpell, MIT license. Includes Tiptap, ProseMirror, linkify and marked: https://wysiwriter.com/wysiwriter/wysiwriter-licenses.txt */';
const SHARED = {
  absWorkingDir: here, banner: { js: BANNER }, bundle: true, charset: 'ascii', entryPoints: ['src/editor.ts'], legalComments: 'none', loader: { '.css': 'text' },
  metafile: true, minify: true, target: 'es2022',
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
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
await build({ ...SHARED, format: 'esm', outfile: 'dist/index.js',
});
const { metafile } = await build({ ...SHARED, format: 'iife', globalName: 'WysiWriter', outfile: 'dist/wysiwriter.js' });
copyFileSync(join(here, 'src/style.css'), join(out, 'wysiwriter.css'));
writeFileSync(join(out, 'wysiwriter-licenses.txt'), `WYSIwriter: the open source software in it\n\n${notices(metafile)}`);
// Sites import it where there is no page too (Next.js and others render on a server): fails the build if that breaks
