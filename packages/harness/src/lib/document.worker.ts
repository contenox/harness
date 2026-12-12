import { parseStructure, type DocumentKind } from './parseDocument';

self.onmessage = ({ data }: MessageEvent<{ id: number; text: string; kind: DocumentKind }>) => {
  const { id, text, kind } = data;
  try {
    self.postMessage({ id, document: parseStructure(text, kind) });
  } catch {
    self.postMessage({ id, document: null });
  }
};
