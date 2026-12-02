import { refractor } from 'refractor/core';
import markup from 'refractor/markup';
import tsx from 'refractor/tsx';
import type { Format } from './sticker-code.ts';

// Register markup first so the JavaScript grammar can add embedded <script> support.
refractor.register(markup);
refractor.register(tsx);

export type Language = 'tsx' | 'markup';

export function highlightCode(code: string, format: Format, language: Language = format === 'react' ? 'tsx' : 'markup') {
  return refractor.highlight(code, language);
}
