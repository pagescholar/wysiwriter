'use client'; // for Next.js: the editor needs a browser

import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { replace } from 'wysiwriter';

// Use it the way you use a textarea:
// <WysiWriter value={text} onChange={(event) => setText(event.target.value)} />
export default function WysiWriter(props: ComponentPropsWithoutRef<'textarea'>) {
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!textarea.current) return;
    const writer = replace(textarea.current, { format: 'markdown' });
    return () => writer.destroy();
  }, []);

  return <textarea {...props} ref={textarea} />;
}
