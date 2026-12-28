# WYSIwriter

**A div with style. And grammar.**

WYSIwriter is a WYSIWYG and Markdown editor for the forms on your website, by [JSpell](https://www.jspell.com/). It replaces a textarea with an editor and saves the text back to the same textarea as HTML or Markdown, so your form works the way it does now.

You can [try it at wysiwriter.com](https://wysiwriter.com/) or read [the documentation](https://wysiwriter.com/docs).

## What makes it different?

WYSIwriter is a finished editor for the forms you already have. Add it to a textarea, and your visitors get a toolbar while your form keeps working the way it does now.

You can also add our plugin, [`wysiwriter-grammar`](https://www.npmjs.com/package/wysiwriter-grammar), to check spelling and grammar right inside the editor. No AI.

## How do I install it?

```sh
npm install wysiwriter
```

```js
import { replace } from 'wysiwriter';

const writer = replace('#comment', { format: 'markdown' });
writer.on('change', () => console.log(writer.getMarkdown()));
```

If you don't use a build tool, download `wysiwriter.js` from [the latest release](https://github.com/pagescholar/wysiwriter/releases/latest), copy it to your website, and include it in your page:

```html
<textarea name="comment" data-wysiwriter data-wysiwriter-format="markdown"></textarea>
<script src="/wysiwriter/wysiwriter.js"></script>
```

## How do I use it with React or Vue?

Copy the component for your framework from the `examples` folder in this package. You can then use it the same way you use a textarea:

- React 18 and 19: `examples/react.jsx`, or `examples/react.tsx` for TypeScript, and [the React guide](https://wysiwriter.com/react)
- Vue 3: `examples/WysiWriter.vue` and [the Vue guide](https://wysiwriter.com/vue)

## What does it include?

- Headings, bold, italics, underline, superscript, subscript, alignment, lists, checklists, quotes, code, links, tables and images
- HTML or Markdown, for both loading and saving your text
- A toolbar you can change, including your own buttons
- Your own colors and fonts, using CSS
- Plugins, including the ones you write yourself
- TypeScript types
- Your textarea's own settings, including `required`, `maxlength` and its error messages for screen readers

You can safely import WYSIwriter in code that also runs on your server.

## Will it change the text I already have?

It keeps everything in the list above, and `<kbd>` and `<mark>`. Other formatting is removed when someone edits the text, such as font colors and sizes, `<details>` and videos. If your text has these, please try a few of your own pages first.

Markdown can't hold everything that HTML can. When you save Markdown:

- Underline, superscript, subscript, `<kbd>` and `<mark>` are saved as HTML tags, the way GitHub does it.
- Alignment and merged table cells are lost. Use HTML if you need them.
- Footnotes such as `[^1]` are kept as text. A footnote with more than one paragraph isn't supported.
- Front matter (the settings between two `---` lines at the top of a file) is kept, but the person writing doesn't see it.

## Does it work with a Content-Security-Policy?

Yes. If your policy doesn't allow inline styles, add the stylesheet to your page. The editor will see that it's there and won't add its own:

```html
<link rel="stylesheet" href="/wysiwriter/wysiwriter.css">
```

With a build tool, use `import 'wysiwriter/wysiwriter.css'`.

## Does it send my text anywhere?

No. The editor by itself doesn't send anything, and your browser's own spell check stays on.

Please sanitize the text on your server, whether you save HTML or Markdown. If you save Markdown, sanitize the HTML you make from it. WYSIwriter removes scripts, unknown tags and unsafe addresses, but someone could submit your form without it.

If a text includes pictures from other websites, the browser loads them from there when the text is opened.

## How do I check spelling and grammar?

Add our plugin, [`wysiwriter-grammar`](https://www.npmjs.com/package/wysiwriter-grammar). It checks US English spelling and grammar right inside the editor. No AI.

The plugin is a separate package with its own license, and its source code isn't in this repository. You can also write your own plugin and use your own server.

## How do I build it from source?

You need Node.js 22 or later, and Chrome for the tests:

```sh
git clone https://github.com/pagescholar/wysiwriter.git
cd wysiwriter
npm ci --ignore-scripts
npm test
```

`npm start` builds the editor and opens it on a page you can try, at http://127.0.0.1:8090/.

## Can I contribute, or make my own version?

Yes to both. [CONTRIBUTING.md](https://github.com/pagescholar/wysiwriter/blob/main/CONTRIBUTING.md) explains how to report a problem or send us a change. You can also fork WYSIwriter and use it any way the MIT license allows. We only ask that you give your version its own name, so that people know who made it.

## License

WYSIwriter has an [MIT license](https://github.com/pagescholar/wysiwriter/blob/main/LICENSE). It is built with [Tiptap](https://tiptap.dev/) and ProseMirror, and `npm install` brings them with it. The single file `wysiwriter.js` has them inside, and their licenses are in `wysiwriter-licenses.txt` next to it.
