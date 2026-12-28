# Maintaining WYSIwriter

How we look after this project. It's public so that contributors know what to expect.

## Issues

- We try to answer new issues within a week, even if the answer is only that we saw it.
- Labels: `bug`, `feature`, `question`, `docs`, `accessibility`, `good first issue`, `needs information`.
- We close an issue that has needed more information for 30 days. It can be opened again.
- A security problem reported in public: hide the details, move it to a private advisory, and thank the person.

## Pull requests

- Every change to `main` goes through a pull request, ours included, and the tests have to pass.
- Read all of the code before running it on your own computer, `package.json`, `package-lock.json` and `.github` first. Be extra careful with those.
- Try the change by hand in Chrome and Firefox. Try Safari when it affects selecting or typing.
- Squash and merge, so each change is one commit. The author stays the author.
- If the answer is no, say so soon and say why.

## Dependencies

Tiptap has an exact version in `package.json`, because its packages need to match each other and we rely on how it reads HTML and Markdown. Update all of its packages together, on their own, and look closely at the Markdown and unsafe text tests. If Tiptap releases a security fix, update it right away, because websites get it through us.

## Versions

Before 1.0, a fix is a new last number (0.2.0 to 0.2.1), and everything else is a new middle number. From 1.0 we follow [semantic versioning](https://semver.org/). These count as public: everything in `index.d.ts`, the `data-wysiwriter` attributes, the toolbar's button names, the CSS variables and classes in the documentation, and the HTML and Markdown that the editor saves.

## Releasing

1. In a pull request, change the version in `package.json` with `npm version <number> --no-git-tag-version`, and put the date in `CHANGELOG.md`.
2. Merge it. On GitHub, create a release with the tag `v` and the number, such as `v0.2.0`, paste the notes from the changelog, and attach the three files that `npm run build` puts in `script`.
3. The `Publish` workflow tests that tag and sends it to npm. It uses npm's trusted publishing, so there is no token to keep or lose, and npm shows which commit the package was built from.
4. The new version waits on npmjs.com, under Staged Packages. Look through its files, then approve it with two-factor sign-in. Nobody can install it before that.

A bad release: don't delete it. Run `npm deprecate` on it with a short reason, and release a fix.
