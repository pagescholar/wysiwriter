# Contributing to WYSIwriter

Thank you for helping. You don't need to be a programmer: a clear report of something that went wrong is just as useful as a fix.

## How do I report a problem?

[Open an issue](https://github.com/pagescholar/wysiwriter/issues) and tell us what you did, what you expected, and what happened. Please include your browser and the version of WYSIwriter. If the problem is with a certain text, include the smallest piece of HTML or Markdown that shows it. Please don't include private text, because issues are public.

If you think it's a security problem, please don't open an issue. [SECURITY.md](SECURITY.md) explains how to tell us privately.

Questions about the spelling and grammar plugin are welcome here too, though its code is in another place.

## What kind of changes do you accept?

Fixes, tests, clearer documentation, and better support for screen readers and keyboards are always welcome. You can send these right away.

For a new feature, please open an issue first so we can agree on it before you spend your time. WYSIwriter is meant to stay small: an editor that takes the place of a textarea. We will probably say no to something that:

- sends the text anywhere, or adds tracking of any kind
- loads files from another website
- works just as well as a plugin or as one of your own buttons
- adds a large dependency for a small feature

If we say no, that isn't a judgment of your work. You can still build it as a plugin or in your own fork.

## How do I send a change?

1. Fork the repository and create a branch.
2. Run `npm ci --ignore-scripts`, make your change, and run `npm test`. If Chrome isn't in its usual place, set `CHROME_PATH`.
3. Add a test to `test/editor.test.mjs` that fails without your change.
4. If people who use WYSIwriter will notice the change, add a line to `CHANGELOG.md`. If you change a function or an option, update `index.d.ts` too.
5. Open a pull request, and tell us what it does and why.

Please keep each pull request to one change. We test in Chrome and Firefox before we accept it.

Two rules matter more than the others:

- **Never lose someone's text.** Whatever the editor loads and can hold, it has to save again, in HTML and in Markdown.
- **Never let a script in.** Websites show what WYSIwriter saves. Changes to `src/address.ts`, or to how HTML and Markdown are read, need a test with unsafe text.

## Where is everything?

| File | What it does |
|---|---|
| `src/editor.ts` | The editor, its toolbar and its functions |
| `src/formats.ts` | What a text can hold, and how it is written as Markdown |
| `src/marks.ts` | Underline, superscript and other HTML tags, and alignment |
| `src/address.ts` | Which addresses are safe for links and images |
| `src/style.css`, `src/icons.ts` | How it looks |
| `index.d.ts` | The TypeScript types, written by hand and checked by the tests |

## Who owns my contribution?

You do. By sending it, you agree that it can be used under this project's [MIT license](LICENSE), and that you have the right to share it. If you wrote it at work, check that your employer agrees. We don't ask you to sign anything.

## Can I make my own version?

Yes. The MIT license lets you change WYSIwriter, use it in paid products and publish your version. You need to keep our copyright notice and the ones in `wysiwriter-licenses.txt`.

The license is for the code, not for the names WYSIwriter and JSpell. Please give your version its own name and npm package, and don't suggest that we made it or support it. It's fine to say that it's "based on WYSIwriter".

## How do we treat each other?

Everyone here follows the [code of conduct](CODE_OF_CONDUCT.md).
