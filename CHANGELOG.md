# Changelog

This project uses [semantic versioning](https://semver.org/). Before version 1.0, a new middle number (0.2 to 0.3) can include changes you need to make in your own code. We list those first.

## 0.3.1 (2026-12-29)

### Fixed

- Typing lagged in long texts: about a third of a second for each key at 50,000 words, and two thirds at 100,000, because the browser laid out the hidden textarea's whole text again at every key. Now a key takes about as long as in a plain text box (18 ms at 100,000 words in Chrome). `required` works as before. Safari before version 18 doesn't have the CSS property this uses, so long texts there are as before.

## 0.3.0 (2026-12-27)

### Changed

- Tiptap is now a normal dependency, not a copy inside our file. `npm audit` and other tools can see it, and your build tool can share it with the rest of your project. `import 'wysiwriter'` works the way it did.
- `dist/index.js` has only our own code, and it isn't minified, so you can read it.
- `wysiwriter.js`, the single file for pages without a build tool, isn't in the npm package anymore. Download it from [the releases on GitHub](https://github.com/pagescholar/wysiwriter/releases/latest).

### Added

- Types for `writer.editor`, the Tiptap editor inside.

## 0.2.0 (2026-12-27)

### Changed

- The files for your website are now in the `dist` folder of the package: `dist/wysiwriter.js` and `dist/wysiwriter-licenses.txt`. `import 'wysiwriter'` works the way it did.
- The examples have only the editor. Add the spelling and grammar plugin if you want it.

### Added

- Underline, superscript, subscript, alignment, `<kbd>` and `<mark>` are kept. In 0.1.0 they were removed when someone edited the text.
- Toolbar buttons: `underline`, `superscript`, `subscript`, `left`, `center` and `right`. They aren't in the toolbar unless you add them.
- Footnotes and front matter are kept in Markdown.
- `maxlength`: a message shows when the text is too long, and the form isn't sent until it's shorter. The formatting counts, because it's part of the text you save.
- `required` and the textarea's `aria-` settings, such as `aria-describedby` and `aria-invalid`, now reach screen readers.
- `wysiwriter.css`, for pages with a Content-Security-Policy that doesn't allow inline styles. The editor also has its styles there without this file.
- A React example in TypeScript, and types for `writer.plugins` and `lent`.

### Fixed

- Screen readers found two text boxes, the editor and the textarea behind it. Now they find one.

## 0.1.0 (2026-12-27)

The first version.
