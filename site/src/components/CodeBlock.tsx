import { useMemo } from 'react';
import type { ReactNode, Ref } from 'react';
import { highlightCode } from '../lib/highlight';
import type { Language } from '../lib/highlight';
import type { Format } from '../lib/sticker-code';

type Token = ReturnType<typeof highlightCode>['children'][number];

function renderToken(token: Token, key: number): ReactNode {
  if (token.type === 'text') return token.value;
  if (token.type !== 'element') return null;
  const classes = token.properties.className;
  return <span key={key} className={Array.isArray(classes) ? classes.join(' ') : undefined}>
    {token.children.map(renderToken)}
  </span>;
}

export function CodeBlock({ code, format, language, label, codeRef }: {
  code: string;
  format: Format;
  language?: Language;
  label: string;
  codeRef?: Ref<HTMLElement>;
}) {
  const tokens = useMemo(() => highlightCode(code, format, language).children.map(renderToken), [code, format, language]);
  return <pre className="code" tabIndex={0} aria-label={label}><code ref={codeRef}>{tokens}</code></pre>;
}
