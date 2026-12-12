import { useEffect, useRef, useState } from 'react';
import type { DocumentKind, DocumentStructure } from '../lib/parseDocument';

// One parser per open document. Queue only the latest draft while the worker is busy.
export function useDocumentStructure(text: string, kind?: DocumentKind) {
  const [result, setResult] = useState<{ document: DocumentStructure | null; text: string }>();
  const request = useRef<((text: string) => void) | null>(null);
  useEffect(() => {
    if (!kind) return;
    setResult(undefined);
    const worker = new Worker(new URL('../lib/document.worker.ts', import.meta.url), {
      type: 'module',
    });
    let version = 0;
    let busy = false;
    let latest = '';
    let timer: ReturnType<typeof setTimeout>;
    const parse = () => {
      if (busy) return;
      busy = true;
      worker.postMessage({ id: version, text: latest, kind });
    };
    request.current = draft => {
      latest = draft;
      version++;
      clearTimeout(timer);
      if (version === 1) parse();
      else timer = setTimeout(parse, 140);
    };
    worker.onmessage = ({
      data,
    }: MessageEvent<{ id: number; document: DocumentStructure | null }>) => {
      busy = false;
      if (data.id === version) setResult({ document: data.document, text: latest });
      else {
        clearTimeout(timer);
        parse();
      }
    };
    worker.onerror = () => setResult({ document: null, text: latest });
    return () => {
      clearTimeout(timer);
      request.current = null;
      worker.terminate();
    };
  }, [kind]);
  useEffect(() => {
    request.current?.(text);
  }, [kind, text]);
  return { document: result?.document, current: !!kind && result?.text === text };
}
