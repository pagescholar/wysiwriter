/** index.d.ts is written by hand: this does not compile when it says something else than the code */
import type * as made from '../src/editor.ts';
import type * as said from 'wysiwriter';

export const functions = (all: typeof made): Pick<typeof said, 'DEFAULT_TOOLBAR' | 'get' | 'replace' | 'use' | 'lent'> => all;
export const options = (all: Required<said.Options>): Required<made.Options> => all;
export const optionsToo = (all: Required<made.Options>): Required<said.Options> => all;
export const instance = (all: said.Instance): made.Instance => all;
