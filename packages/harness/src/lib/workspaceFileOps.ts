import { ROOT_DIR } from '../pages/chat/lib/workspaceTree';
import { cwdApiFetch } from './projectRuntime';
import { parentDir } from './workspaceEvents';

export const FILE_REQUEST_TIMEOUT_MS = 15_000;

async function call(
  root: string,
  method: string,
  endpoint: string,
  query: Record<string, string>,
  body?: unknown,
): Promise<void> {
  const params = new URLSearchParams({ ...query, root });
  await cwdApiFetch<void>(root, `${endpoint}?${params}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    timeoutMs: FILE_REQUEST_TIMEOUT_MS,
    responseType: 'none',
  });
}

export function joinPath(dir: string, name: string): string {
  const clean = name.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  return dir ? `${dir}/${clean}` : clean;
}

export function validName(name: string): boolean {
  const clean = name.trim().replace(/\\/g, '/');
  if (clean === '' || clean.startsWith('/')) return false;
  return clean.split('/').every(part => part !== '' && part !== '.' && part !== '..');
}

export const createFile = (root: string, path: string) =>
  call(root, 'POST', '/api/files', {}, { path, content: '' });

export const createFolder = (root: string, path: string) =>
  call(root, 'POST', '/api/folders', {}, { path });

export const movePath = (root: string, path: string, newPath: string) =>
  call(root, 'PUT', '/api/files/move', {}, { path, newPath });

export const deletePath = (root: string, path: string, isDirectory: boolean) =>
  call(root, 'DELETE', isDirectory ? '/api/folders' : '/api/files', { path });

export function foldersDownTo(dir: string, target: string): string[] {
  const out: string[] = [];
  for (let current = parentDir(target); current !== ROOT_DIR; current = parentDir(current)) {
    out.unshift(current);
    if (current === dir) break;
  }
  return out;
}
