/** WysiWriter: a small rich text and Markdown editor that takes a textarea's place. Docs: https://wysiwriter.com/docs */
export type Format = 'html' | 'markdown';
export interface Options {
  /** What the textarea's value is, read and written. 'html' when left out */
  format?: Format;
  /** For this editor only */
  plugins?: Plugin[];
  /** Names of buttons, `|` between groups; '' for no toolbar. All of them: bold italic underline strike superscript subscript link
   * heading bullets numbers quote code left center right undo redo */
  toolbar?: string;
  /** Your own buttons, after the others */
  buttons?: { text: string; label?: string; onClick(writer: Instance): void }[];
}
export interface Events {
  change: () => void;
  focus: () => void;
  blur: () => void;
}
export interface Instance {
  /** '' when there is no text */
  getHTML(): string;
  /** Loads a text: it counts as saved, and Undo does not go back past it */
  setHTML(html: string): void;
  getMarkdown(): string;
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
  /** What each plugin offers, by its name */
  readonly plugins: Plugins;
  /** The Tiptap editor inside. To have its types, install `@tiptap/core` and write `writer.editor as Editor` */
  editor: any;
}
/** A plugin's own types can add what it offers here: `declare module 'wysiwriter' { interface Plugins { mine?: Mine } }` */
export interface Plugins { [name: string]: unknown }
export interface Button { text: string; label?: string; onClick(): void }
export interface Host {
  writer: Instance;
  textarea: HTMLTextAreaElement;
  /** The whole editor, toolbar included */
  box: HTMLElement;
  addButton(button: Button): HTMLButtonElement;
  /** Shows a few words for a moment */
  say(text: string): void;
  /** Shows a line under the text until it is replaced; '' takes it away */
  notice(text: string): void;
  setBrowserSpelling(on: boolean): void;
}
export interface Plugin { name: string; start(host: Host): { offers?: unknown; stop?(): void } | void }
export const DEFAULT_TOOLBAR: string;
/** Puts an editor in a textarea's place */
export function replace(target: string | HTMLTextAreaElement, options?: Options): Instance;
/** The editor already on a textarea */
export function get(target: string | HTMLTextAreaElement): Instance | undefined;
/** Adds a plugin to every editor on the page */
export function use(plugin: Plugin): void;
/** Parts of ProseMirror for plugins, which must not bring their own copy: two on a page do not work together */
export const lent: { closeHistory: (transaction: any) => any; TextSelection: any };
