/**
 * Formats that Markdown has no signs for: they are HTML tags in both ways of saving, as GitHub reads them. And the alignment of
 * paragraphs and headings, which Markdown has no way to hold.
 */
import { Extension, Mark, type AnyExtension } from '@tiptap/core';

/** `styles`: how Word and Google Docs paste the same thing */
function tagMark(name: string, tag: string, styles: { style: string }[] = [], shortcut?: string): AnyExtension {
  const opening = `<${tag}>`;
  const starts = new RegExp(`^${opening}`, 'i');
  const stops = new RegExp(`\\\\[\\s\\S]|\`+|</${tag}>`, 'gi');
  return Mark.create({
    name,
    parseHTML: () => [{ tag }, ...styles.map((rule) => ({ ...rule, consuming: false }))],
    renderHTML: () => [tag, 0],
    addKeyboardShortcuts() { return shortcut ? { [shortcut]: () => this.editor.commands.toggleMark(name) } : {}; },
    parseMarkdown: (token, helpers) => helpers.applyMark(name, helpers.parseInline(token.tokens ?? [])),
    renderMarkdown: (node, helpers) => `${opening}${helpers.renderChildren(node)}</${tag}>`,
    // Read here, not as a piece of HTML, so that Markdown inside the tag still counts
    markdownTokenizer: {
      name,
      level: 'inline',
      start: (source) => source.toLowerCase().indexOf(opening),
      tokenize: (source, _tokens, lexer) => {
        if (!starts.test(source)) return undefined;
        stops.lastIndex = opening.length;
        for (let stop = stops.exec(source); stop; stop = stops.exec(source)) {
          if (stop[0].startsWith('`')) {
            // A closing tag inside code is not one
            const end = source.indexOf(stop[0], stops.lastIndex);
            if (end >= 0) stops.lastIndex = end + stop[0].length;
          } else if (!stop[0].startsWith('\\')) {
            const text = source.slice(opening.length, stop.index);
            return text ? { type: name, raw: source.slice(0, stops.lastIndex), text, tokens: lexer.inlineTokens(text) } : undefined;
          }
        }
        return undefined;
      },
    },
  });
}

const underlined = { style: 'text-decoration', getAttrs: (value: string | HTMLElement) => (String(value).includes('underline') ? null : false) };
export const tagMarks = [
  tagMark('underline', 'u', [underlined, { ...underlined, style: 'text-decoration-line' }], 'Mod-u'),
  tagMark('superscript', 'sup', [{ style: 'vertical-align=super' }]),
  tagMark('subscript', 'sub', [{ style: 'vertical-align=sub' }]),
  tagMark('keyboard', 'kbd'),
  tagMark('highlight', 'mark'),
];

const ALIGNED = ['paragraph', 'heading'];
const ALIGNMENTS = new Set(['left', 'center', 'right', 'justify']);
/** From the attribute's text: where the page's security policy forbids inline styles, `style` is empty for a text being read */
const STYLED = /(?:^|;)\s*text-align\s*:\s*([a-z]+)/i;
export type Alignment = 'left' | 'center' | 'right' | 'justify';
export const Align = Extension.create({
  name: 'align',
  addGlobalAttributes: () => [{
    types: ALIGNED,
    attributes: {
      align: {
        default: null,
        parseHTML: (element) => {
          // Older pages and Word: <p align="center">, <center>
          const wanted = (STYLED.exec(element.getAttribute('style') ?? '')?.[1] || element.getAttribute('align') || (element.closest('center') ? 'center' : '')).toLowerCase();
          return ALIGNMENTS.has(wanted) ? wanted : null;
        },
        renderHTML: ({ align }) => (align ? { style: `text-align: ${align}` } : {}),
      },
    },
  }],
});
