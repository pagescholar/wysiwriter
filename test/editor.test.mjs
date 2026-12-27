/**
 * The editor in a real browser, without a window. Needs `npm run build` first (npm test does it).
 *
 *   npm test                        Chrome, where it is usually installed
 *   CHROME_PATH=/path/to/chrome npm test
 *   FIREFOX_PATH=/path/to/firefox npm test
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];
const firefox = process.env.FIREFOX_PATH;
let server; let address; let browser; let page; let errors;
const run = (f, ...args) => page.evaluate(f, ...args);

before(async () => {
  const executablePath = firefox ?? CHROME.find((path) => path && existsSync(path));
  if (!executablePath) throw new Error('No Chrome found: set CHROME_PATH');
  server = await serve();
  address = `http://127.0.0.1:${server.address().port}`;
  browser = await puppeteer.launch({ headless: true, executablePath, ...(firefox ? { browser: 'firefox' } : { args: ['--no-first-run'] }) });
});
after(async () => { await browser?.close(); server?.close(); });

async function open(path) {
  await page?.close();
  page = await browser.newPage();
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(address + path);
  await run(() => {
    window.w = WysiWriter.get('#paper');
    window.area = document.getElementById('paper');
    window.text = w.editor.view.dom;
    window.box = area.previousElementSibling;
    window.caret = (at) => w.editor.commands.setTextSelection(at);
    window.press = (label) => box.querySelector(`button[aria-label="${label}"]`).click();
    /** An editor on a new textarea. `use` gets both; the page is left as it was */
    window.fresh = (attributes, options, use) => {
      const t = document.createElement('textarea');
      for (const [name, value] of Object.entries(attributes)) t.setAttribute(name, value);
      document.body.append(t);
      const e = WysiWriter.replace(t, options);
      try { return use(e, t); } finally { e.destroy(); t.remove(); }
    };
    /** Markdown in and out, twice */
    window.trip = (markdown) => { w.setMarkdown(markdown); const once = w.getMarkdown(); w.setMarkdown(once); return [once, w.getMarkdown() === once]; };
  });
}
beforeEach(() => open('/'));
const same = async (markdown) => assert.deepEqual(await run((m) => trip(m), markdown), [markdown, true]);
const html = (given) => run((h) => { w.setHTML(h); return w.getHTML(); }, given);

test('the textarea goes on working', async () => {
  assert.deepEqual(await run(() => [w.isDirty(), area.value === area.defaultValue]), [false, true]);
  assert.deepEqual(await run(() => {
    const seen = [];
    for (const n of ['input', 'change']) area.addEventListener(n, () => seen.push(n));
    w.on('change', () => seen.push('writer'));
    w.setHTML('<p>one two</p>'); caret(5); w.insertText('<b>&');
    return [area.value, w.isDirty(), seen];
  }), ['<p>one &lt;b&gt;&amp;two</p>', true, ['input', 'writer']]);
  assert.deepEqual(await run(() => { area.value = '<p>old</p>'; return [w.getText(), w.isDirty()]; }), ['old', false]);
  assert.deepEqual(await run(async () => { area.form.reset(); await new Promise((r) => setTimeout(r, 50)); return w.getText(); }), 'One two three');
  assert.deepEqual(errors, []);
});

test('typing, undo, and leaving', async () => {
  await run(() => { w.setHTML(''); window.changes = 0; area.addEventListener('change', () => changes++); w.focus(); });
  await page.keyboard.type('Hi');
  await run(() => document.activeElement.blur());
  assert.deepEqual(await run(() => [area.value, changes]), ['<p>Hi</p>', 1]);
  assert.equal(await run(() => { w.setHTML('<p>kept</p>'); w.editor.commands.undo(); return w.getText(); }), 'kept');
});

test('destroy gives the textarea back as it was', async () => {
  assert.deepEqual(await run(() => { w.setHTML('<p>kept</p>'); w.destroy(); return [area.value, Object.hasOwn(area, 'value'), area.hasAttribute('aria-hidden'), area.tabIndex, area.className, document.querySelector('.wysiwriter')]; }),
    ['<p>kept</p>', false, false, 0, '', null]);
});

test('a value property that React put on the textarea is kept', async () => {
  assert.deepEqual(await run(() => {
    const t = document.createElement('textarea'); document.body.append(t);
    const base = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value'); let tracked = '';
    Object.defineProperty(t, 'value', { configurable: true, get: () => base.get.call(t), set: (v) => { tracked = v; base.set.call(t, v); } });
    const e = WysiWriter.replace(t); let heard = false;
    t.addEventListener('input', () => { heard = t.value !== tracked; });
    e.insertText('x'); t.value = '<p>y</p>';
    return [heard, tracked, e.getHTML()];
  }), [true, '<p>y</p>', '<p>y</p>']);
});

test('Markdown comes back as it was', async () => {
  await same('# Title\n\nA **b** *i* ~~s~~ `c` [l](https://x.com)\n\n1. one\n2. two\n   - in\n\n> quote\n\n```js\nx<1\n```\n\n---\n\n###### small\n\nend');
  await same('before\n\n| A   | B   |\n| --- | ---: |\n| 1   | 2   |\n\nafter');
  await same('- [x] done\n- [ ] todo');
  await same('see ![alt](/a.png) here');
});

test('signs that a writer typed stay signs in Markdown', async () => {
  const typed = '<p>1. not a list</p><p># not a heading</p><p>- a dash</p><p>&gt; not a quote</p><p>2 * 3 * 4 _x_ [a](b)</p><p>---</p><p>&lt;u&gt;no&lt;/u&gt;</p>';
  assert.equal(await run((h) => { w.setHTML(h); w.setMarkdown(w.getMarkdown()); return w.getHTML(); }, typed), typed);
});

test('formats that Markdown has no signs for are tags', async () => {
  await same('<u>under **bold**</u> x<sup>2</sup> H<sub>2</sub>O <kbd>Ctrl</kbd> <mark>new</mark>');
  await same('a <u>`</u>` b</u> c');
  await same('| A                |\n| ---------------- |\n| <kbd>Tab</kbd> x |');
  const all = '<p><u>u</u> <sup>2</sup> <sub>2</sub> <kbd>k</kbd> <mark>m</mark></p>';
  assert.equal(await html(all), all);
  assert.equal(await html('<p><span style="text-decoration: underline">u</span> x<span style="vertical-align: super">2</span></p>'), '<p><u>u</u> x<sup>2</sup></p>');
});

test('alignment in HTML', async () => {
  const centred = '<p style="text-align: center;">Signed</p><h2 style="text-align: right;">Title</h2><p>x</p>';
  assert.equal(await html(centred), centred);
  assert.equal(await html('<center><p>a</p></center><p align="right">b</p><p style="text-align: evil">c</p>'), '<p style="text-align: center;">a</p><p style="text-align: right;">b</p><p>c</p>');
  assert.equal(await run(() => w.getMarkdown()), 'a\n\nb\n\nc');
});

test('footnotes', async () => {
  await same('Text[^1] and[^a_b].\n\n[^1]: The note, *all* of it\n\n[^a_b]: Another');
  assert.deepEqual(await run(() => trip('A[^1]\n\n[^1]: one\n[^2]: two')), ['A[^1]\n\n[^1]: one\n\n[^2]: two', true]);
  await same('## Title[^1]');
  await same('A regular expression, `\\[^1\\]`, and[^2]');
  await same('a \\[b\\] c');
});

test('front matter is kept, and is not shown', async () => {
  const front = '---\ntitle: "A"\ntags:\n  - b\n---\n\n';
  assert.deepEqual(await run((f) => { w.setMarkdown(`${f}# Hi`); return [w.getText(), w.getMarkdown(), w.getHTML()]; }, front), ['Hi', `${front}# Hi`, '<h1>Hi</h1>']);
  assert.deepEqual(await run((f) => fresh({}, { format: 'markdown' }, (e, t) => { t.value = `${f}x`; e.editor.commands.focus('end'); e.insertText('y'); return t.value; }), front), `${front}xy`);
  assert.equal(await run(() => { w.setMarkdown('new'); return w.getMarkdown(); }), 'new');
  // A writer's own text between two lines across the page must never disappear
  assert.equal(await run(() => { w.setHTML('<hr><p>Note: this</p><hr>'); w.setMarkdown(w.getMarkdown()); return w.getText(); }), 'Note: this');
});

test('unsafe text', async () => {
  assert.deepEqual(await run(async () => {
    window.hacked = 0;
    w.setHTML('<p onclick="hacked=1">a<img src=x onerror="hacked=1"><script>hacked=1</' + 'script></p><a href="javascript:hacked=1">b</a><sup onclick="hacked=1" style="position:fixed">c</sup>');
    w.setMarkdown(`${w.getMarkdown()} <u onclick="hacked=1">d</u> <kbd><img src=x onerror="hacked=1"></kbd> <mark>[e](javascript:hacked=1)</mark>`);
    await new Promise((r) => setTimeout(r, 150));
    return [hacked, /onclick|onerror|script|fixed/.test(w.getHTML() + text.innerHTML)];
  }), [0, false]);
  assert.deepEqual(await run(() => ['[x](javascript:a)', '[x](java&#115;cript:a)', '[x](javascript&colon;a)', '![x](data:text/html,a)', '![x](file:///a)', '[x](https://a.example/b_(c))', '[^1]: [x](javascript:a)'].map((m) => { w.setMarkdown(m); return w.getMarkdown(); })),
    ['x', 'x', 'x', 'x', 'x', '[x](https://a.example/b_(c))', '[^1]: x']);
  assert.deepEqual(await run(() => ['<img src=" javascript:a">', '<img src="https://a.example/x) [c](javascript:a">', '<pre><code>```\n[c](javascript:a)</code></pre>'].map((h) => { w.setHTML(h); return w.getMarkdown(); })),
    ['', '![](https://a.example/x%29%20[c]%28javascript:a)', '````\n```\n[c](javascript:a)\n````']);
});

test('toolbar', async () => {
  assert.equal(await run(() => { w.setHTML('<p>one</p>'); caret({ from: 1, to: 4 }); press('Underline'); press('Superscript'); press('Center'); return w.getHTML(); }), '<p style="text-align: center;"><u><sup>one</sup></u></p>');
  assert.equal(await run(() => box.querySelector('[aria-label="Center"]').getAttribute('aria-pressed')), 'true');
  assert.equal(await run(() => { press('Center'); press('Underline'); press('Superscript'); return w.getHTML(); }), '<p>one</p>');
  await run(() => { w.focus(); });
  await page.keyboard.down('Alt'); await page.keyboard.press('F10'); await page.keyboard.up('Alt');
  const at = () => run(() => document.activeElement.getAttribute('aria-label'));
  assert.equal(await at(), 'Bold');
  await page.keyboard.press('ArrowRight');
  assert.equal(await at(), 'Italic');
});

test('maxlength', async () => {
  const state = () => run(() => [area.validationMessage, box.querySelector('.wysiwriter-limit').textContent, text.getAttribute('aria-invalid'), area.form.checkValidity()]);
  const message = 'This text is too long: 12 of 10 characters, with its formatting.';
  // Loaded by the page: as it is, as in a textarea
  await run(() => { area.maxLength = 10; w.setHTML('<p>123456</p>'); });
  assert.deepEqual(await state(), ['', '', null, true]);
  await run(() => { w.setHTML('<p>123</p>'); caret(4); w.insertText('45'); });
  assert.deepEqual(await state(), [message, message, 'true', false]);
  await run(() => w.editor.commands.undo());
  assert.deepEqual(await state(), ['', '', null, true]);
  await run(() => { w.insertText('45'); area.maxLength = 100; });
  assert.deepEqual(await state(), ['', '', null, true]);
  // The page's own message stays
  await run(() => { area.maxLength = 10; area.setCustomValidity('Ours'); w.insertText('6'); });
  assert.equal((await state())[0], 'Ours');
});

test('what screen readers hear', async () => {
  const of = (...names) => run((all) => all.map((name) => text.getAttribute(name)), names);
  assert.deepEqual(await of('role', 'aria-label', 'aria-required', 'aria-invalid', 'aria-describedby'), ['textbox', 'Your text', null, null, null]);
  await run(() => { area.required = true; area.setAttribute('aria-invalid', 'true'); area.setAttribute('aria-describedby', 'error'); });
  assert.deepEqual(await of('aria-required', 'aria-invalid', 'aria-describedby'), ['true', 'true', 'error']);
  await run(() => { area.required = false; area.removeAttribute('aria-invalid'); area.removeAttribute('aria-describedby'); area.readOnly = true; });
  assert.deepEqual(await of('aria-required', 'aria-invalid', 'aria-describedby', 'aria-readonly', 'contenteditable'), [null, null, null, 'true', 'false']);
  if (!firefox) {
    const boxes = [];
    const walk = (node) => { if (node.role === 'textbox') boxes.push(node.name); node.children?.forEach(walk); };
    walk(await page.accessibility.snapshot());
    assert.deepEqual(boxes, ['Your text']);
  }
});

test('styles, also where the page allows no inline ones', async () => {
  const border = () => run(() => getComputedStyle(box).borderTopStyle);
  assert.equal(await border(), 'solid');
  await open('/strict/page.html');
  assert.equal(await border(), 'solid');
  await run(() => { w.setHTML('<p style="text-align: center;">a</p>'); });
  assert.equal(await run(() => getComputedStyle(text.firstChild).textAlign), 'center');
  await open('/strict/linked.html');
  assert.equal(await border(), 'solid');
  assert.deepEqual(errors, []); // nothing was refused
});

test('plugins', async () => {
  assert.deepEqual(await run(() => {
    console.error = () => {};
    let ends = 0;
    WysiWriter.use({ name: 'own', start: ({ writer, addButton }) => { addButton({ text: 'Mine', onClick: () => writer.insertText('mine') }); return { offers: { n: 1 }, stop: () => ends++ }; } });
    WysiWriter.use({ name: 'bad', start: () => { throw new Error('no'); } });
    const out = fresh({}, {}, (e, t) => { [...t.previousElementSibling.querySelectorAll('button')].find((b) => b.textContent === 'Mine').click(); return [w.plugins.own.n, e.plugins.own.n, e.getText()]; });
    return [...out, ends];
  }), [1, 1, 'mine', 1]);
});
