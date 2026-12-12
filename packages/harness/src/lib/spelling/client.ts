import type { SpellingReply, SpellingRequest, WorkerResponse } from './protocol';

let worker: Worker | undefined;
let users = 0;
let sequence = 0;
const pending = new Map<
  number,
  { resolve: (reply: SpellingReply) => void; reject: (error: Error) => void }
>();
function stop() {
  worker?.terminate();
  worker = undefined;
  for (const request of pending.values()) request.reject(new Error('Spelling unavailable'));
  pending.clear();
}
export function acquireSpellingWorker() {
  // A window can have several mounted editors. Share the parsed dictionaries.
  users++;
  return {
    request,
    release() {
      users--;
      queueMicrotask(() => {
        if (users === 0) stop();
      });
    },
  };
}
function request(input: SpellingRequest): Promise<SpellingReply> {
  if (!worker) {
    worker = new Worker(new URL('./spelling.worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = stop;
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      const request = pending.get(data.id);
      pending.delete(data.id);
      if (data.kind === 'error') request?.reject(new Error('Spelling unavailable'));
      else request?.resolve(data);
    };
  }
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker!.postMessage({ ...input, id });
  });
}
