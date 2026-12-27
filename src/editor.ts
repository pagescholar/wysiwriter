/**
 * WysiWriter: a small rich text and Markdown editor that takes a textarea's place. It sends nothing anywhere.
 *
 *   <textarea name="comment" data-wysiwriter></textarea>
 *   <script src="/wysiwriter/wysiwriter.js"></script>
 *
 * or `const writer = WysiWriter.replace('#comment', { format: 'markdown', toolbar: 'bold italic | link' })`.
 *
 * The textarea goes on working as a textarea: its value is the text as HTML or Markdown, both ways; it fires input and change;
 * its placeholder, rows, maxlength, required, disabled, readonly, spellcheck, label, ARIA descriptions and form (sending and
 * Reset) count. More comes from plugins (see Plugin). Built on Tiptap and ProseMirror (MIT).
 */
import { Editor } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { formats, splitFrontMatter } from './formats.ts';
import { ICONS } from './icons.ts';
import type { Alignment } from './marks.ts';
import STYLE from './style.css';

export type Format = 'html' | 'markdown';
export interface Options {
  /** What the textarea's value is, read and written. Also `data-wysiwriter-format`. 'html' when left out */
  format?: Format;
  /** For this editor only, before those given to use() */
  plugins?: Plugin[];
  /** Names of buttons, `|` between groups; '' for no toolbar. Also `data-wysiwriter-toolbar`. TOOLS has them all */
  toolbar?: string;
  /** The site's own buttons, after the others */
  buttons?: { text: string; label?: string; onClick(writer: Instance): void }[];
}
export interface Events {
  /** The writer, or a function that inserts, changed the text. Not fired by setHTML, setMarkdown or setting the textarea's value */
  change: () => void;
  focus: () => void;
  blur: () => void;
}
export interface Instance {
  /** '' when there is no text */
  getHTML(): string;
  /** Loads a text: it counts as saved, and Undo does not go back past it. Scripts, styles and unknown tags are left out */
  setHTML(html: string): void;
  getMarkdown(): string;
  /** As setHTML */
  setMarkdown(markdown: string): void;
  getText(): string;
  /** At the caret, or in place of the selection */
  insertHTML(html: string): void;
  insertMarkdown(markdown: string): void;
  insertText(text: string): void;
  isEmpty(): boolean;
  /** Changed since it was opened, loaded or marked as saved */
  isDirty(): boolean;
  markSaved(): void;
  setReadOnly(readOnly: boolean): void;
  focus(): void;
  /** Returns a function that stops listening */
  on<K extends keyof Events>(event: K, listener: Events[K]): () => void;
  /** Puts the textarea back, with the text in it */
  destroy(): void;
  /** What each plugin offers the site's code, by the plugin's name */
  readonly plugins: Plugins;
  /** Tiptap's editor, for anything else */
  editor: Editor;
}

/** A plugin's own types can add what it offers here, by its name */
export interface Plugins { [name: string]: unknown }
export interface Button { text: string; label?: string; onClick(): void }
/** What a plugin gets to work with, besides the writer */
export interface Host {
  writer: Instance;
  textarea: HTMLTextAreaElement;
  /** The whole editor, toolbar included */
  box: HTMLElement;
  /** Adds a button at the toolbar's end */
  addButton(button: Button): HTMLButtonElement;
  /** Shows a few words for a moment */
  say(text: string): void;
  /** Shows a line under the text until it is replaced; '' takes it away */
  notice(text: string): void;
  /** Turns the browser's own spell check off while the plugin does its work, and on again. It stays off where the textarea has
   * spellcheck="false" */
  setBrowserSpelling(on: boolean): void;
}
/** `start` runs once for each editor. `offers` goes to writer.plugins; `stop` runs when the editor is taken away */
export interface Plugin { name: string; start(host: Host): { offers?: unknown; stop?(): void } | void }

const ATTRIBUTE = 'data-wysiwriter';
const STYLE_ID = 'wysiwriter-style';
const HEADING_LEVEL = 2;
const NOTE_MS = 2500;
/** Set in style.css: whether the page has the styles already */
const STYLES_LOADED = '--wysiwriter-styles';
/** The textarea's settings that count in the editor, besides those it reads when it starts */
const ARIA = ['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-errormessage', 'aria-invalid', 'aria-required'];
const WATCHED = ['class', 'dir', 'disabled', 'lang', 'maxlength', 'placeholder', 'readonly', 'required', ...ARIA];
const LINE_HEIGHT_EM = 1.5;
export const DEFAULT_TOOLBAR = 'bold italic strike link | heading bullets numbers quote code | undo redo';
const SOURCE_CLASS = 'wysiwriter-source';
const instances = new WeakMap<HTMLTextAreaElement, Instance>();
/** Parts of ProseMirror for plugins, which must not bring their own copy: two on a page do not work together */
export const lent = { closeHistory, TextSelection };
/** Those of use(), and how to add one to each editor there is */
const everywhere: Plugin[] = [];
const adders = new Set<(plugin: Plugin) => void>();

/** `active`: the name of the format the button turns on, shown as pressed at the caret */
interface Tool { label: string; run(editor: Editor): void; active?: string | { align: Alignment } }
/** A tag of marks.ts */
const mark = (name: string, label: string): Tool => ({ label, active: name, run: (e) => e.chain().focus().toggleMark(name).run() });
/** Pressed again, the text goes back to the page's own alignment */
const align = (to: Alignment, label: string): Tool => ({
  label, active: { align: to },
  run: (e) => {
    const align = e.isActive({ align: to }) ? null : to;
    e.chain().focus().updateAttributes('paragraph', { align }).updateAttributes('heading', { align }).run();
  },
});
const TOOLS: Record<string, Tool> = {
  bold: { label: 'Bold', active: 'bold', run: (e) => e.chain().focus().toggleBold().run() },
  italic: { label: 'Italic', active: 'italic', run: (e) => e.chain().focus().toggleItalic().run() },
  strike: { label: 'Strikethrough', active: 'strike', run: (e) => e.chain().focus().toggleStrike().run() },
  underline: mark('underline', 'Underline'),
  superscript: mark('superscript', 'Superscript'),
  subscript: mark('subscript', 'Subscript'),
  link: { label: 'Link', active: 'link', run: () => {} }, // opens the address row
  heading: { label: 'Heading', active: 'heading', run: (e) => e.chain().focus().toggleHeading({ level: HEADING_LEVEL }).run() },
  bullets: { label: 'Bulleted list', active: 'bulletList', run: (e) => e.chain().focus().toggleBulletList().run() },
  numbers: { label: 'Numbered list', active: 'orderedList', run: (e) => e.chain().focus().toggleOrderedList().run() },
  quote: { label: 'Quote', active: 'blockquote', run: (e) => e.chain().focus().toggleBlockquote().run() },
  code: { label: 'Code', active: 'code', run: (e) => e.chain().focus().toggleCode().run() },
  left: align('left', 'Align left'),
  center: align('center', 'Center'),
  right: align('right', 'Align right'),
  undo: { label: 'Undo', run: (e) => e.chain().focus().undo().run() },
  redo: { label: 'Redo', run: (e) => e.chain().focus().redo().run() },
};

/** The textarea's own value, past anything a page or a framework (React) has put over it */
// Imported on a server there is no page: replace() is never called there
const nativeValue = typeof HTMLTextAreaElement === 'undefined' ? undefined! : Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!;

function find(target: string | HTMLTextAreaElement): HTMLTextAreaElement {
  const found = typeof target === 'string' ? document.querySelector(target) : target;
  if (!(found instanceof HTMLTextAreaElement)) throw new Error(`WysiWriter: no textarea at ${String(target)}`);
  return found;
}

/** Adds a plugin to every editor on the page, those there now and those to come */
export function use(plugin: Plugin): void {
  everywhere.push(plugin);
  for (const add of adders) add(plugin);
}

/** The editor already on a textarea */
export const get = (target: string | HTMLTextAreaElement): Instance | undefined => instances.get(find(target));

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = className;
  parent?.append(made);
  return made;
}

/** Unless the page links style.css itself */
function addStyles(box: HTMLElement): void {
  if (document.getElementById(STYLE_ID) || getComputedStyle(box).getPropertyValue(STYLES_LOADED)) return;
  const style = element('style', '');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  document.head.prepend(style); // first, so the site's own rules win
  if (style.sheet) return;
  // The page's security policy refused it. This way it is allowed, though it comes after the site's own rules
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

export function replace(target: string | HTMLTextAreaElement, options: Options = {}): Instance {
  const textarea = find(target);
  const existing = instances.get(textarea);
  if (existing) return existing;
  const listeners = new AbortController();
  const { signal } = listeners;
  const box = element('div', 'wysiwriter');
  const toolbar = element('div', 'wysiwriter-tools', box);
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Formatting');
  const linkRow = element('div', 'wysiwriter-link', box);
  linkRow.hidden = true;
  const place = element('div', 'wysiwriter-text', box);
  const limit = element('div', 'wysiwriter-limit', box);
  limit.setAttribute('role', 'status');
  const line = element('div', 'wysiwriter-notice', box);
  line.setAttribute('role', 'status');
  const note = element('div', 'wysiwriter-note', box);
  note.setAttribute('role', 'status');
  textarea.before(box);
  addStyles(box);
  // Still in the page, unseen: its label and the browser's "fill in this field" lead to the editor
  textarea.classList.add(SOURCE_CLASS);
  const { tabIndex } = textarea;
  textarea.tabIndex = -1;
  // Or a screen reader would find two text boxes
  const ariaHidden = textarea.getAttribute('aria-hidden');
  textarea.setAttribute('aria-hidden', 'true');

  const listening: { [K in keyof Events]: Set<Events[K]> } = { change: new Set(), focus: new Set(), blur: new Set() };
  const emit = <K extends keyof Events>(event: K, ...details: Parameters<Events[K]>) => {
    for (const listener of listening[event]) (listener as (...all: Parameters<Events[K]>) => void)(...details);
  };
  const html = () => (editor.isEmpty ? '' : editor.getHTML());
  /** The settings at the top of a Markdown text, which are not the writer's */
  let frontMatter = '';
  const markdown = () => frontMatter + (editor.isEmpty ? '' : editor.getMarkdown());
  /** What the editor shows of a text */
  const shown = (text: string, contentType: Format) => {
    const split = contentType === 'markdown' ? splitFrontMatter(text) : { frontMatter: '', text };
    frontMatter = split.frontMatter;
    return split.text;
  };
  const wantedFormat = options.format ?? textarea.dataset.wysiwriterFormat ?? 'html';
  if (wantedFormat !== 'html' && wantedFormat !== 'markdown') throw new Error(`WysiWriter: format is html or markdown, not "${wantedFormat}"`);
  const format: Format = wantedFormat;
  const value = format === 'markdown' ? markdown : html;
  let writerChanged = false;
  let atFocus = '';
  let browserSpelling = true;
  /** What the page says about the textarea is said about the editor */
  const textAttributes = () => {
    const attributes: Record<string, string> = {
      role: 'textbox', 'aria-multiline': 'true', spellcheck: String(browserSpelling && textarea.spellcheck),
      'aria-label': [...textarea.labels].map((l) => l.textContent!.trim()).join(' '),
      ...(textarea.required && { 'aria-required': 'true' }),
      ...(textarea.readOnly && { 'aria-readonly': 'true' }),
      ...(textarea.disabled && { 'aria-disabled': 'true' }),
    };
    for (const name of ARIA) if (textarea.hasAttribute(name)) attributes[name] = textarea.getAttribute(name)!;
    if (tooLong) attributes['aria-invalid'] = 'true';
    return attributes;
  };

  // --- maxlength ---
  let tooLong = '';
  /** As in a textarea, only what the writer changed counts, not a long text that the page loaded. A browser cuts off what is typed
   * past the limit; here that could break a tag, or lose words, so the text stays and the form waits until it is shorter */
  const checkLength = (changed: boolean) => {
    const over = changed && textarea.maxLength >= 0 && value().length > textarea.maxLength;
    const before = tooLong;
    tooLong = over ? `This text is too long: ${value().length} of ${textarea.maxLength} characters, with its formatting.` : '';
    if (tooLong === before) return;
    limit.textContent = tooLong;
    // The page's own message stays
    if (!textarea.validity.customError || textarea.validationMessage === before) textarea.setCustomValidity(tooLong);
    if (!tooLong !== !before) refreshAttributes();
  };

  const editor = new Editor({
    element: place,
    extensions: formats(),
    content: shown(textarea.value, format),
    contentType: format,
    editable: !textarea.disabled && !textarea.readOnly,
    // The page's security policy may forbid inline styles added by libraries; ours are in STYLE
    injectCSS: false,
    editorProps: { attributes: textAttributes },
    onUpdate: () => {
      nativeValue.set!.call(textarea, value());
      writerChanged = true;
      checkLength(true);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      emit('change');
    },
    onFocus: () => { atFocus = html(); emit('focus'); },
    onBlur: () => {
      // As a textarea does: once, on leaving it with a different text
      if (html() !== atFocus) textarea.dispatchEvent(new Event('change', { bubbles: true }));
      emit('blur');
    },
    onTransaction: () => showState(),
  });

  const refreshAttributes = () => editor.view.setProps({ attributes: textAttributes });
  let saved = html();
  /** Shows a text that came from the page, not from the writer */
  const load = (text: string, contentType: Format) => {
    if (text !== (contentType === 'markdown' ? markdown() : html())) {
      editor.commands.setContent(shown(text, contentType), { emitUpdate: false, contentType });
      // A new start: nothing to undo
      const { doc, plugins } = editor.state;
      editor.view.updateState(EditorState.create({ doc, plugins }));
      showState();
    }
    saved = html();
    writerChanged = false;
    checkLength(false);
  };

  const buttons: { button: HTMLButtonElement; name: string }[] = [];
  const addTool = (group: HTMLElement, icon: keyof typeof ICONS | undefined, label: string, action: () => void) => {
    const button = element('button', '', group);
    Object.assign(button, { type: 'button', title: label, innerHTML: icon ? ICONS[icon] : '' });
    button.setAttribute('aria-label', label);
    button.addEventListener('mousedown', (event) => event.preventDefault()); // the caret stays in the text
    button.addEventListener('click', action);
    return button;
  };
  const wanted = options.toolbar ?? textarea.dataset.wysiwriterToolbar ?? DEFAULT_TOOLBAR;
  for (const names of wanted.split('|')) {
    const group = element('span', '', toolbar);
    for (const name of names.trim().split(/\s+/).filter(Boolean)) {
      const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
      if (!tool) { console.warn(`WysiWriter: no button named "${name}". There are: ${Object.keys(TOOLS).join(' ')}`); continue; }
      buttons.push({ name, button: addTool(group, name as keyof typeof ICONS, tool.label, name === 'link' ? () => openLink() : () => tool.run(editor)) });
    }
  }
  if (options.buttons?.length) {
    const group = element('span', '', toolbar);
    for (const { text, label, onClick } of options.buttons) addTool(group, undefined, label ?? text, () => onClick(instance)).textContent = text;
  }
  const extra = element('span', '', toolbar);
  const usable = () => [...toolbar.querySelectorAll<HTMLButtonElement>('button:enabled')];
  let stop: HTMLButtonElement | undefined;
  /** Only one button can be reached with Tab: the last one used, or the first when that one is off */
  function setStop(wantedStop = stop): void {
    const all = usable();
    stop = wantedStop && all.includes(wantedStop) ? wantedStop : all[0];
    for (const button of toolbar.querySelectorAll('button')) button.tabIndex = button === stop ? 0 : -1;
  }
  /** A site that asked for no toolbar gets none, whatever its plugins add */
  const noToolbar = !wanted.trim() && !options.buttons?.length;
  const showToolbar = () => { setStop(); toolbar.hidden = noToolbar || !toolbar.querySelector('button'); };
  showToolbar();

  function showState(): void {
    for (const { button, name } of buttons) {
      const { active } = TOOLS[name]!;
      if (active) button.setAttribute('aria-pressed', String(editor.isActive(active)));
      else button.disabled = !(name === 'undo' ? editor.can().undo() : editor.can().redo());
    }
    setStop();
    const { doc } = editor.state;
    const blank = doc.childCount === 1 && doc.firstChild!.type.name === 'paragraph' && !doc.firstChild!.childCount;
    place.dataset.placeholder = blank ? textarea.placeholder : '';
  }

  // --- the link's address, in a row under the toolbar ---
  const address = element('input', '', linkRow);
  Object.assign(address, { type: 'url', placeholder: 'https://' });
  address.setAttribute('aria-label', 'Link address');
  const closeLink = () => { linkRow.hidden = true; editor.commands.focus(); };
  const setLink = (href: string) => {
    const link = editor.chain().extendMarkRange('link');
    if (!href) link.unsetLink().run();
    else {
      const full = /^[a-z][a-z\d+.-]*:/i.test(href) ? href : `https://${href}`;
      // Nothing selected: the address is the text
      const done = editor.state.selection.empty && !editor.isActive('link')
        ? editor.chain().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href: full } }] }).run()
        : link.setLink({ href: full }).run();
      if (!done) return say('That address cannot be used.');
    }
    closeLink();
  };
  const openLink = () => {
    linkRow.hidden = !linkRow.hidden;
    if (linkRow.hidden) return void editor.commands.focus();
    address.value = editor.getAttributes('link').href ?? '';
    address.focus();
  };
  for (const [text, action] of [['Save', () => setLink(address.value.trim())], ['Remove', () => setLink('')]] as const) {
    const button = element('button', '', linkRow);
    Object.assign(button, { type: 'button', textContent: text });
    button.addEventListener('click', action);
  }
  address.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); setLink(address.value.trim()); }
    if (event.key === 'Escape') closeLink();
  });

  let noteTimer: ReturnType<typeof setTimeout>;
  function say(text: string): void {
    clearTimeout(noteTimer);
    note.textContent = text;
    noteTimer = setTimeout(() => { note.textContent = ''; }, NOTE_MS);
  }
  // --- the toolbar by keyboard: one Tab stop, then arrows, Home and End (W3C's toolbar pattern) ---
  toolbar.addEventListener('focusin', (event) => setStop(event.target as HTMLButtonElement), { signal });
  toolbar.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); return editor.view.focus(); }
    const all = usable();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowRight: (at + 1) % all.length, ArrowLeft: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    all[to]?.focus();
  }, { signal });
  // As in TinyMCE and CKEditor
  editor.view.dom.addEventListener('keydown', (event) => {
    if (!event.altKey || event.key !== 'F10' || toolbar.hidden) return;
    event.preventDefault();
    stop?.focus();
  }, { signal });
  textarea.addEventListener('focus', () => editor.view.focus(), { signal });
  // The browser puts the first value back after this event
  textarea.form?.addEventListener('reset', () => setTimeout(() => load(nativeValue.get!.call(textarea), format)), { signal });
  // Code that sets the textarea's value, as it did before the editor came, changes the text here too
  const own = Object.getOwnPropertyDescriptor(textarea, 'value');
  const under = own?.set ? own : nativeValue;
  Object.defineProperty(textarea, 'value', {
    configurable: true,
    enumerable: true,
    get: () => under.get!.call(textarea),
    set: (text: string | null) => { under.set!.call(textarea, text); load(text ?? '', format); },
  });
  const applyEditable = () => { if (editor.isEditable === (textarea.disabled || textarea.readOnly)) editor.setEditable(!editor.isEditable, false); };
  /** The text's direction and language are the textarea's own */
  const setLanguage = () => {
    for (const name of ['dir', 'lang']) {
      const wantedValue = textarea.getAttribute(name);
      if (wantedValue === null) box.removeAttribute(name);
      else if (box.getAttribute(name) !== wantedValue) box.setAttribute(name, wantedValue);
    }
  };
  setLanguage();
  const attributes = new MutationObserver(() => {
    // React and Vue write the whole class attribute when it changes, which would show the textarea again
    if (!textarea.classList.contains(SOURCE_CLASS)) textarea.classList.add(SOURCE_CLASS);
    setLanguage();
    applyEditable();
    checkLength(writerChanged);
    refreshAttributes();
    showState();
  });
  attributes.observe(textarea, { attributes: true, attributeFilter: WATCHED });
  // React and Vue move a textarea without knowing of the editor before it, as when a list is sorted: the editor goes along
  const moves = new MutationObserver(() => {
    const parent = textarea.parentNode;
    if (!parent || textarea.previousSibling === box) return;
    const hadFocus = editor.view.hasFocus();
    parent.insertBefore(box, textarea);
    if (hadFocus) editor.view.focus();
    moves.observe(parent, { childList: true });
  });
  moves.observe(textarea.parentNode!, { childList: true });
  if (textarea.hasAttribute('rows')) box.style.setProperty('--wysiwriter-rows', `${textarea.rows * LINE_HEIGHT_EM}em`); // a variable, so the site's own height rule wins
  showState();

  const instance: Instance = {
    editor,
    plugins: {},
    getHTML: html,
    setHTML: (text) => { load(text, 'html'); nativeValue.set!.call(textarea, value()); },
    getMarkdown: markdown,
    setMarkdown: (text) => { load(text, 'markdown'); nativeValue.set!.call(textarea, value()); },
    getText: () => {
      // A line for each paragraph, heading and list item
      const lines: string[] = [];
      editor.state.doc.descendants((node) => {
        if (node.isTextblock) lines.push(node.textBetween(0, node.content.size, '', (leaf) => (leaf.type.name === 'hardBreak' ? '\n' : '')));
        return !node.isTextblock;
      });
      return lines.join('\n');
    },
    insertHTML: (text) => { editor.commands.insertContent(text); },
    insertMarkdown: (text) => {
      const { content = [] } = editor.markdown!.parse(text);
      // A single paragraph goes into the sentence at the caret, as insertHTML does
      editor.commands.insertContent(content.length === 1 && content[0]!.type === 'paragraph' ? content[0]!.content ?? [] : content);
    },
    insertText: (text) => { editor.view.dispatch(editor.state.tr.insertText(text)); },
    isEmpty: () => editor.isEmpty,
    isDirty: () => html() !== saved,
    markSaved: () => { saved = html(); },
    setReadOnly: (readOnly) => { textarea.readOnly = readOnly; applyEditable(); },
    focus: () => { editor.view.focus(); },
    on: (event, listener) => { listening[event].add(listener); return () => { listening[event].delete(listener); }; },
    destroy: () => {
      attributes.disconnect();
      moves.disconnect();
      if (own) Object.defineProperty(textarea, 'value', own);
      else delete (textarea as { value?: string }).value;
      clearTimeout(noteTimer);
      adders.delete(add);
      for (const stop of stops) stop();
      listeners.abort();
      editor.destroy();
      box.remove();
      textarea.classList.remove(SOURCE_CLASS);
      textarea.tabIndex = tabIndex;
      if (ariaHidden === null) textarea.removeAttribute('aria-hidden');
      else textarea.setAttribute('aria-hidden', ariaHidden);
      if (tooLong && textarea.validationMessage === tooLong) textarea.setCustomValidity('');
      instances.delete(textarea);
    },
  };
  instances.set(textarea, instance);

  const stops: (() => void)[] = [];
  const host: Host = {
    writer: instance, textarea, box, say,
    addButton: ({ text, label, onClick }) => {
      const button = addTool(extra, undefined, label ?? text, onClick);
      button.textContent = text;
      showToolbar();
      return button;
    },
    notice: (text) => { line.textContent = text; },
    setBrowserSpelling: (on) => {
      if (on === browserSpelling) return;
      browserSpelling = on;
      refreshAttributes();
    },
  };
  const add = (plugin: Plugin) => {
    if (Object.hasOwn(instance.plugins, plugin.name)) return;
    instance.plugins[plugin.name] = undefined;
    // A plugin that fails leaves a working editor
    try {
      const started = plugin.start(host);
      if (started?.stop) stops.push(started.stop);
      instance.plugins[plugin.name] = started?.offers;
    } catch (error) {
      console.error(`WysiWriter: the plugin "${plugin.name}" could not start.`, error);
    }
  };
  for (const plugin of [...options.plugins ?? [], ...everywhere]) add(plugin);
  adders.add(add);
  return instance;
}

const start = () => { for (const area of document.querySelectorAll<HTMLTextAreaElement>(`textarea[${ATTRIBUTE}]`)) replace(area); };
// Those above the script at once, so that the page's next script finds them; those below it when the page is read
if (typeof document !== 'undefined') {
  start();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
}
