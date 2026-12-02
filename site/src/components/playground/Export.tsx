import { useRef, useState } from 'react';
import { CodeBlock } from '../CodeBlock';
import { FORMATS, stickerCode } from '../../lib/sticker-code';
import type { Format } from '../../lib/sticker-code';
import type { PeelOptions, PreviewProps } from '../../lib/playground';

export function Export({ sticker, settings }: { sticker: PreviewProps; settings: PeelOptions }) {
  const [format, setFormat] = useState<Format>('react');
  const [copy, setCopy] = useState<{ code: string; ok: boolean } | null>(null);
  const codeElement = useRef<HTMLElement>(null);
  const code = stickerCode(format, sticker, settings);
  const status = copy?.code === code ? copy.ok ? 'copied' : 'selected' : null;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopy({ code, ok: true });
    } catch {
      const element = codeElement.current;
      const selection = window.getSelection();
      if (element && selection && element.textContent === code) {
        const range = document.createRange();
        range.selectNodeContents(element);
        selection.removeAllRanges();
        selection.addRange(range);
        setCopy({ code, ok: false });
      }
    }
  }

  return (
    <section className="wb-export" aria-labelledby="wb-code-title">
      <h2 id="wb-code-title">Your code</h2>
      <div className="wb-code-window">
        <div className="wb-code-bar">
          <fieldset className="wb-formats" aria-label="Code format">
            {FORMATS.map(({ id, label }) => (
              <label key={id}>
                <input type="radio" name="code-format" value={id} checked={format === id}
                  onChange={() => { setFormat(id); setCopy(null); }} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <span className="wb-code-file">{FORMATS.find(({ id }) => id === format)!.file}</span>
          <button className="wb-button wb-primary" type="button" onClick={copyCode}>{status === 'copied' ? 'Copied' : 'Copy code'}</button>
        </div>
        <CodeBlock format={format} code={code} label="Generated sticker code" codeRef={codeElement} />
      </div>
      <p className={status === 'selected' ? 'wb-copy-hint' : 'wb-sr-only'} role="status">
        {status === 'copied' ? 'Code copied to the clipboard.' : status === 'selected' ? 'Code selected. Use your browser’s copy command.' : ''}
      </p>
      {sticker.finish === 'mirror' && (
        <p className="wb-code-note">The snippet uses the built-in reflection. To supply your own, call <code>engine.setMirrorSource(source)</code>.</p>
      )}
    </section>
  );
}
