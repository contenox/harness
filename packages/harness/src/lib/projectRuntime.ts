import { useEffect, useState } from 'react';
import i18n from '../i18n';
import { api } from './api';
import { ApiError, apiFetch, describeRequestError, type ApiFetchOptions } from './fetch';
import type { WorkspaceRoot } from './types';
import { projectForCwd } from './workspaceRoots';

/**
 * Per-project runtime routing. In the desktop app every project folder has its own runtime
 * reachable under `/rt/<key>/(api|acp|ui)`; the default runtime serves global traffic on
 * unprefixed paths. Without the Electron bridge (web build, dev mode) every prefix is '' so
 * everything keeps hitting the one same-origin runtime.
 */

type Bridge = NonNullable<Window['contenoxDesktop']>;

function bridge(): Bridge | null {
  if (typeof window === 'undefined') return null;
  const b = window.contenoxDesktop;
  return b && typeof b.ensureProjectRuntime === 'function' ? b : null;
}

export function hasProjectBridge(): boolean {
  return bridge() !== null;
}

export function normalizeProjectPath(path: string): string {
  const trimmed = path.trim();
  const stripped = trimmed.replace(/[\\/]+$/, '');
  return stripped === '' ? trimmed : stripped;
}

function normalizePrefix(prefix: string): string {
  const p = prefix.trim().replace(/\/+$/, '');
  if (p === '') return '';
  return p.startsWith('/') ? p : `/${p}`;
}

const prefixCache = new Map<string, Promise<string>>();
// The desktop initializes its default runtime before showing the window. Project startup has
// a 60-second readiness check; allow it to return its own diagnosis before the IPC deadline.
const PROJECT_START_TIMEOUT_MS = 75_000;

async function startProject(bridge: Bridge, path: string): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(i18n.t('tree.runtime_timeout', { path }))),
      PROJECT_START_TIMEOUT_MS,
    );
  });
  try {
    const result = await Promise.race([bridge.ensureProjectRuntime(path), deadline]);
    if (result.ok) return normalizePrefix(result.prefix);
    throw new Error(
      'The selected workspace is unavailable.' + (result.error ? ' ' + result.error : ''),
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Starts (or reuses) the runtime of a project folder and returns its URL prefix. Returns ''
 * (same origin) when there is no bridge or the bridge selects the shared dev runtime.
 * Failures are not cached, so the next call tries again.
 */
export function ensureProjectPrefix(path: string, opts?: { force?: boolean }): Promise<string> {
  const b = bridge();
  const key = normalizeProjectPath(path);
  if (!b || key === '') return Promise.resolve('');
  if (opts?.force) prefixCache.delete(key);
  const cached = prefixCache.get(key);
  if (cached) return cached;
  const pending = startProject(b, key).catch(error => {
    if (prefixCache.get(key) === pending) prefixCache.delete(key);
    throw error;
  });
  prefixCache.set(key, pending);
  return pending;
}

export function invalidateProjectPrefix(path: string): void {
  prefixCache.delete(normalizeProjectPath(path));
}

/** Test hook. */
export function resetProjectRuntimeCaches(): void {
  prefixCache.clear();
  rootsCache = null;
}

export function withPrefix(prefix: string, url: string): string {
  return prefix === '' ? url : `${prefix}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function acpWsUrl(prefix: string, loc?: { protocol: string; host: string }): string {
  const l = loc ?? window.location;
  const protocol = l.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${l.host}${prefix}/acp`;
}

/** True for the supervisor's "this project's runtime was idle-stopped" response. */
export function isRuntimeNotRunning(status: number, body: unknown): boolean {
  if (status !== 503) return false;
  if (typeof body === 'string') return body.includes('runtime_not_running');
  if (typeof body === 'object' && body !== null) {
    return (body as { error?: unknown }).error === 'runtime_not_running';
  }
  return false;
}

function apiErrorIsNotRunning(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 503) return false;
  const raw = (err.details as { raw?: unknown } | undefined)?.raw;
  return isRuntimeNotRunning(503, raw ?? err.message);
}

const ROOTS_TTL_MS = 10_000;
let rootsCache: { expiresAt: number; roots: Promise<WorkspaceRoot[]> } | null = null;

export function invalidateKnownRoots(): void {
  rootsCache = null;
}

async function loadRoots(): Promise<WorkspaceRoot[]> {
  if (rootsCache && Date.now() < rootsCache.expiresAt) return rootsCache.roots;
  const roots = api.getWorkspaceRoots().then(
    response => response.roots ?? [],
    error => {
      throw new Error(i18n.t('tree.roots_failed', { reason: describeRequestError(error) }));
    },
  );
  const entry = { roots, expiresAt: Infinity };
  rootsCache = entry;
  try {
    const result = await roots;
    entry.expiresAt = Date.now() + ROOTS_TTL_MS;
    return result;
  } catch (error) {
    if (rootsCache === entry) rootsCache = null;
    throw error;
  }
}

/**
 * The project (workspace root) path that owns `cwd`, or '' when there is no bridge, no project
 * contains it, or the owner is the default root (such traffic stays on the default runtime).
 */
export async function projectPathForCwd(cwd: string | null | undefined): Promise<string> {
  if (!cwd || !hasProjectBridge()) return '';
  const roots = await loadRoots();
  const project = projectForCwd(cwd, roots);
  // The default root is served by the default runtime (unprefixed); never start a second one for it.
  if (!project || project.default) return '';
  return project.path;
}

export async function prefixForCwd(
  cwd: string | null | undefined,
  opts?: { force?: boolean },
): Promise<string> {
  const project = await projectPathForCwd(cwd);
  return project === '' ? '' : ensureProjectPrefix(project, opts);
}

/** apiFetch routed to the runtime owning `cwd`; re-ensures the runtime once on 503 runtime_not_running. */
export async function cwdApiFetch<T>(
  cwd: string | null | undefined,
  url: string,
  options?: ApiFetchOptions,
): Promise<T> {
  return fetchWithProjectPrefix<T>(force => prefixForCwd(cwd, { force }), url, options);
}

/** An explicitly selected non-default inventory must never fall back to the default instance. */
export function projectApiFetch<T>(project: string, url: string, options?: ApiFetchOptions) {
  return fetchWithProjectPrefix<T>(
    async force => {
      const prefix = await ensureProjectPrefix(project, { force });
      if (!prefix) throw new Error('The selected workspace is unavailable.');
      return prefix;
    },
    url,
    options,
  );
}

async function fetchWithProjectPrefix<T>(
  resolve: (force?: boolean) => Promise<string>,
  url: string,
  options?: ApiFetchOptions,
): Promise<T> {
  const prefix = await resolve();
  if (prefix === '') return apiFetch<T>(url, options);
  try {
    return await apiFetch<T>(withPrefix(prefix, url), options);
  } catch (err) {
    if (!apiErrorIsNotRunning(err)) throw err;
    const fresh = await resolve(true);
    return apiFetch<T>(withPrefix(fresh, url), options);
  }
}

/** Raw fetch (for streaming endpoints) routed to the runtime owning `cwd`, with the same 503 retry. */
export async function cwdRawFetch(
  cwd: string | null | undefined,
  url: string,
  init?: RequestInit,
): Promise<Response> {
  const prefix = await prefixForCwd(cwd);
  if (prefix === '') return fetch(url, init);
  const res = await fetch(withPrefix(prefix, url), init);
  if (res.status !== 503) return res;
  let body: unknown = null;
  try {
    body = await res.clone().json();
  } catch {
    body = null;
  }
  if (!isRuntimeNotRunning(503, body)) return res;
  const fresh = await prefixForCwd(cwd, { force: true });
  return fetch(withPrefix(fresh, url), init);
}

/** URL prefix for the runtime owning `cwd`: '' while unresolved or on the default runtime, null while resolving. */
export function useCwdPrefix(cwd: string | null | undefined): string | null {
  const direct = !cwd || !hasProjectBridge();
  const [state, setState] = useState<{ cwd: string | null | undefined; prefix: string } | null>(
    null,
  );
  useEffect(() => {
    if (direct) return;
    let cancelled = false;
    void prefixForCwd(cwd).then(
      prefix => {
        if (!cancelled) setState({ cwd, prefix });
      },
      () => {
        if (!cancelled) setState(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [cwd, direct]);
  if (direct) return '';
  return state && state.cwd === cwd ? state.prefix : null;
}
