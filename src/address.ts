/**
 * The addresses a text may hold, in links and pictures. A site shows what its editor saved, so an address that would run a script
 * there must not get into the text, nor out of it as Markdown.
 */
/** Those of Tiptap's links */
const LINK_SCHEMES = new Set(['http', 'https', 'ftp', 'ftps', 'mailto', 'tel', 'callto', 'sms', 'cid', 'xmpp']);
/** Not the writer's own disk (Word's file:), nor whole pictures inside the text (data:) */
const IMAGE_SCHEMES = new Set(['http', 'https']);
/** Browsers skip these in an address: "java<tab>script:" is "javascript:" */
const SKIPPED = /[\p{Cc}\p{Cf}\p{Z}]/gu;
const SCHEME = /^([a-z][a-z\d+.-]*):/i;

/** Markdown reads "&#58;" and "\:" in an address as ":" */
const asMarkdownReads = (address: string) => (address.includes('&')
  ? new DOMParser().parseFromString(address.replaceAll('<', '&lt;'), 'text/html').body.textContent! : address).replaceAll('\\', '');

/** An address without a scheme is on the site itself */
function allowed(address: unknown, schemes: ReadonlySet<string>): address is string {
  if (typeof address !== 'string' || !address.trim()) return false;
  return [address, asMarkdownReads(address)].every((read) => {
    const scheme = SCHEME.exec(read.replace(SKIPPED, ''))?.[1];
    return scheme === undefined || schemes.has(scheme.toLowerCase());
  });
}
export const isLinkAddress = (address: unknown): address is string => allowed(address, LINK_SCHEMES);
export const isImageAddress = (address: unknown): address is string => allowed(address, IMAGE_SCHEMES);

function isBalanced(address: string): boolean {
  let open = 0;
  for (const char of address) {
    if (char === '(') open++;
    if (char === ')' && --open < 0) return false;
  }
  return open === 0;
}
const percent = (char: string) => [...new TextEncoder().encode(char)].map((byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`).join('');
/** In Markdown's round brackets, where a space or a bracket of its own would end it */
const markdownAddress = (address: string) => address.trim().replace(/[\p{Cc}\p{Z}<>\\]/gu, percent)
  .replace(/[()]/g, (bracket) => (isBalanced(address) ? bracket : percent(bracket)));
/** On one line: an empty line would end the link and start a new paragraph */
const oneLine = (text: unknown) => String(text ?? '').replace(/\s+/g, ' ');

/** "(address "title")" */
export function markdownTarget(address: string, title: unknown): string {
  const words = oneLine(title).replace(/["\\]/g, '\\$&');
  return `(${markdownAddress(address)}${words ? ` "${words}"` : ''})`;
}
/** A picture's description, which is plain words */
export const markdownWords = (text: unknown): string => oneLine(text).replace(/[\\[\]`*_!]/g, '\\$&').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
