/**
 * What a text in WysiWriter can hold: Markdown's vocabulary (GitHub's version) and a few HTML tags beside it (marks.ts).
 * Everything here survives loading, pasting and both ways of saving, with or without a button for it, except what Markdown
 * cannot say: alignment and merged cells.
 */
import { Extension, type AnyExtension, type JSONContent } from '@tiptap/core';
import CodeBlock from '@tiptap/extension-code-block';
import Heading from '@tiptap/extension-heading';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import { Table, TableCell, TableHeader, TableRow, renderTableToMarkdown } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import { isImageAddress, isLinkAddress, markdownTarget, markdownWords } from './address.ts';
import { Align, tagMarks } from './marks.ts';

/** Text a writer typed that Markdown would read as a heading, a list, a quote or a line: "1. " at the start of a paragraph */
const LINE_START = /^([ \t]*)(?:(\d{1,9})([.)])(?=\s|$)|([-+](?=\s|$)|#{1,6}(?=\s|$)|&gt;|>|-{3,}\s*$|={3,}\s*$))/gm;
const escapeLineStarts = (markdown: string) => markdown.replace(LINE_START, (_all, space: string, number?: string, dot?: string, mark?: string) =>
  `${space}${number ? `${number}\\${dot}` : `\\${mark === '&gt;' ? '>' : mark}`}`);

/** "[^1]", which the serializer has escaped. Code comes first, to be stepped over: a regular expression can look the same */
const FOOTNOTE = /\\`|(`+)(?!`)[\s\S]*?[^`]\1(?!`)|\\\[\^((?:[^\s\\[\]]|\\[_*~])+)\\\]/g;
const keepFootnotes = (markdown: string) => markdown.replace(FOOTNOTE, (all: string, _ticks?: string, label?: string) => (label ? `[^${label.replaceAll('\\', '')}]` : all));
/** "[^1]: The note", with the lines right under it */
const FOOTNOTE_TEXT = /^\[\^[^\s\]]+\]:[^\n]*(?:\n(?!\[\^[^\s\]]+\]:)[ \t]*\S[^\n]*)*(?:\n|$)/;
/** Footnotes stay the words they are. Without this, Markdown reads the note as the address of a link */
const Footnotes = Extension.create({
  name: 'footnotes',
  markdownTokenizer: {
    name: 'footnotes',
    level: 'block',
    start: (source) => source.search(/^\[\^[^\s\]]+\]:/m),
    tokenize: (source, _tokens, lexer) => {
      const raw = FOOTNOTE_TEXT.exec(source)?.[0];
      return raw ? { type: 'paragraph', raw, text: raw.trim(), tokens: lexer.inlineTokens(raw.trim()) } : undefined;
    },
  },
});

/** Markdown's shortest line of backticks around code */
const MIN_FENCE = 3;

/** Markdown has no merged cells: the words stay in the first one, and empty cells keep the other columns in their place */
function withoutMerges(table: JSONContent): JSONContent {
  const taken: Set<number>[] = [];
  const content = (table.content ?? []).map((row, y) => {
    const cells: JSONContent[] = [];
    const empty = () => cells.push({ type: 'tableCell', content: [] });
    const fill = () => { while (taken[y]?.has(cells.length)) empty(); };
    for (const cell of row.content ?? []) {
      fill();
      const { colspan = 1, rowspan = 1 } = cell.attrs ?? {};
      for (let below = 1; below < rowspan; below++) for (let i = 0; i < colspan; i++) (taken[y + below] ??= new Set()).add(cells.length + i);
      cells.push(cell);
      for (let i = 1; i < colspan; i++) empty();
    }
    fill();
    return { ...row, content: cells };
  });
  return { ...table, content };
}

const PlainTable = Table.extend({
  // Tiptap's own adds column widths, which are out: they would be styles in the saved HTML
  renderHTML: () => ['table', ['tbody', 0]],
  renderMarkdown: (node, helpers) => renderTableToMarkdown(withoutMerges(node), helpers).trim(),
});

export const formats = (): AnyExtension[] => [
  StarterKit.configure({ underline: false, trailingNode: false, paragraph: false, heading: false, link: false, codeBlock: false }),
  CodeBlock.extend({
    // Fenced with more backticks than the code has in a row, or the code would end the block and count as text
    renderMarkdown: ({ attrs, content }, helpers) => {
      const code = content ? helpers.renderChildren(content) : '';
      const longest = Math.max(0, ...(code.match(/`+/g) ?? []).map((ticks) => ticks.length));
      const fence = '`'.repeat(Math.max(MIN_FENCE, longest + 1));
      return `${fence}${String(attrs?.language ?? '').replace(/[`\s]/g, '')}\n${code}\n${fence}`;
    },
  }),
  Link.extend({
    // An address that is not allowed leaves its words
    parseMarkdown: (token, helpers) => {
      const words = helpers.parseInline(token.tokens ?? []);
      return isLinkAddress(token.href) ? helpers.applyMark('link', words, { href: token.href, title: token.title || null }) : words;
    },
    renderMarkdown: ({ attrs, ...node }, helpers) => {
      const words = helpers.renderChildren(node);
      return isLinkAddress(attrs?.href) ? `[${words}]${markdownTarget(attrs.href, attrs.title)}` : words;
    },
  }).configure({ openOnClick: false, isAllowedUri: (address, { defaultValidate }) => defaultValidate(address) && isLinkAddress(address) }),
  Paragraph.extend({ renderMarkdown(node, helpers, context) { return keepFootnotes(escapeLineStarts(this.parent?.(node, helpers, context) ?? '')); } }),
  Heading.extend({ renderMarkdown(node, helpers, context) { return keepFootnotes(this.parent?.(node, helpers, context) ?? ''); } }).configure({ levels: [1, 2, 3, 4, 5, 6] }),
  ...tagMarks, Align, Footnotes,
  PlainTable.configure({ resizable: false }), TableRow, TableHeader, TableCell,
  TaskList, TaskItem.configure({ nested: true }),
  Image.extend({
    parseHTML: () => [{ tag: 'img[src]', getAttrs: (img) => (isImageAddress(img.getAttribute('src')) ? null : false) }],
    renderHTML: ({ HTMLAttributes: { src, ...rest } }) => ['img', isImageAddress(src) ? { src, ...rest } : rest],
    parseMarkdown: (token, helpers) => (isImageAddress(token.href) ? helpers.createNode('image', { src: token.href, title: token.title, alt: token.text })
      : token.text ? helpers.createTextNode(token.text) : []),
    renderMarkdown: ({ attrs }) => (isImageAddress(attrs?.src) ? `![${markdownWords(attrs.alt)}]${markdownTarget(attrs.src, attrs.title)}` : markdownWords(attrs?.alt)),
  }).configure({ inline: true }),
  Markdown,
];

/** The settings some sites keep at the top of a Markdown file, between two lines of dashes: "title: ..." right under the
 * first. After an empty line it is a writer's own text under a line across the page, and is not hidden */
const FRONT_MATTER = /^---[ \t]*\r?\n(?:#[^\n]*\n)*["']?[\w.-]+["']?[ \t]*:(?:[^\n]*\n)+?---[ \t]*(?:(?:\r?\n)+|$)/;
/** They are not text: the editor keeps them as they are, out of the writer's sight, and puts them back when it saves Markdown */
export function splitFrontMatter(markdown: string): { frontMatter: string; text: string } {
  const frontMatter = FRONT_MATTER.exec(markdown)?.[0] ?? '';
  return { frontMatter, text: markdown.slice(frontMatter.length) };
}
