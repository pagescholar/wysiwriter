/** The toolbar's icons, drawn for WYSIwriter */
const svg = (inside: string) => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;

export const ICONS = {
  bold: svg('<path stroke-width="2.4" d="M6 4h5a3 3 0 0 1 0 6H6zM6 10h6a3 3 0 0 1 0 6H6z"/>'),
  italic: svg('<path d="M9 4h6M5 16h6M12 4 8 16"/>'),
  strike: svg('<path d="M4 10h12M14 6.500C13 4.500 11.500 4 10 4 7.500 4 6 5.500 6 7M6 13.500C7 15.500 8.500 16 10 16c2.500 0 4-1.500 4-3"/>'),
  link: svg('<path d="M8.500 11.500a3 3 0 0 0 4.300 0l2.500-2.500a3 3 0 0 0-4.300-4.300l-1 1M11.500 8.500a3 3 0 0 0-4.300 0L4.700 11A3 3 0 0 0 9 15.300l1-1"/>'),
  heading: svg('<path stroke-width="2.200" d="M5 4v12M15 4v12M5 10h10"/>'),
  bullets: svg('<path d="M8 5h9M8 10h9M8 15h9"/><path stroke-width="3" d="M3.500 5h.01M3.500 10h.01M3.500 15h.01"/>'),
  numbers: svg('<path d="M9 5h8M9 10h8M9 15h8"/><path stroke-width="1.400" d="M3 4l1.500-1v5M3 12.500c.5-1.200 2.700-1 2.500.3C5.400 13.800 3 15 3 16.500h2.700"/>'),
  quote: svg('<path d="M4 4v12M8 6h9M8 10h9M8 14h6"/>'),
  code: svg('<path d="m7 6-4 4 4 4M13 6l4 4-4 4"/>'),
  undo: svg('<path d="M7 4 3.500 7.500 7 11M4 7.500h8a4 4 0 0 1 0 8H9"/>'),
  redo: svg('<path d="m13 4 3.500 3.500L13 11M16 7.500H8a4 4 0 0 0 0 8h3"/>'),
  underline: svg('<path d="M6 3.500v6a4 4 0 0 0 8 0v-6M5 17h10"/>'),
  superscript: svg('<path d="m4 7 7 9M11 7l-7 9"/><path stroke-width="1.400" d="M14 4.500c.4-1.300 2.700-1.200 2.600.2-.1 1.200-2.600 1.900-2.600 3.300h2.800"/>'),
  subscript: svg('<path d="m4 4 7 9M11 4l-7 9"/><path stroke-width="1.400" d="M14 13.500c.4-1.300 2.700-1.200 2.600.2-.1 1.200-2.600 1.900-2.600 3.300h2.800"/>'),
  left: svg('<path d="M3 5h14M3 10h8M3 15h11"/>'),
  center: svg('<path d="M3 5h14M6 10h8M4.500 15h11"/>'),
  right: svg('<path d="M3 5h14M9 10h8M6 15h11"/>'),
};
