import { refractor } from 'refractor/core';
import markup from 'refractor/markup';
import tsx from 'refractor/tsx';
import type { Format } from './sticker-code.ts';

// Register markup first so the JavaScript grammar can add embedded <script> support.
refractor.register(markup);
refractor.register(tsx);

export function highlightCode(code: string, format: Format) {
  return refractor.highlight(code, format === 'react' ? 'tsx' : 'markup');
}
