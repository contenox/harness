import { useSyncExternalStore } from 'react';

export const languages = ['en', 'de', 'fr'] as const;
export type WritingLanguage = (typeof languages)[number];
export type WorkspaceLayout = 'chat' | 'editor';
export interface WritingPreferences {
  layout: WorkspaceLayout;
  floatingChat: boolean;
  spelling: boolean;
  languages: WritingLanguage[];
  allFiles: boolean;
  words: string[];
}

const key = 'contenox.writing.v1';
export function readPreferences(raw: string | null, locale: string): WritingPreferences {
  let value: Partial<WritingPreferences> = {};
  try {
    value = JSON.parse(raw ?? '{}') ?? {};
  } catch {
    /* Start with device defaults. */
  }
  const enabled = languages.filter(
    lang => Array.isArray(value.languages) && value.languages.includes(lang),
  );
  const local = languages.find(lang => locale.split('-')[0] === lang) ?? 'en';
  return {
    layout: value.layout === 'editor' ? 'editor' : 'chat',
    floatingChat: value.floatingChat === true,
    spelling: value.spelling !== false,
    languages: enabled.length ? enabled : [local],
    allFiles: value.allFiles === true,
    words: Array.isArray(value.words)
      ? [
          ...new Set(
            value.words
              .filter((w): w is string => typeof w === 'string')
              .map(w => w.trim())
              .filter(Boolean),
          ),
        ]
      : [],
  };
}

let lastRaw: string | null | undefined;
let current: WritingPreferences;
let memoryOnly: string | undefined;
export function getWritingPreferences(): WritingPreferences {
  let raw: string | null = memoryOnly ?? null;
  try {
    raw = memoryOnly ?? window.localStorage.getItem(key);
  } catch {
    /* Storage may be unavailable. */
  }
  if (raw !== lastRaw || !current) {
    lastRaw = raw;
    current = readPreferences(raw, globalThis.navigator?.language ?? 'en');
  }
  return current;
}
export function updateWritingPreferences(change: Partial<WritingPreferences>) {
  const serialized = JSON.stringify({ ...getWritingPreferences(), ...change });
  try {
    window.localStorage.setItem(key, serialized);
    memoryOnly = undefined;
  } catch {
    memoryOnly = serialized;
  }
  window.dispatchEvent(new Event(key));
}
function subscribe(notify: () => void) {
  const storage = (e: StorageEvent) => {
    if (!e.key || e.key === key) notify();
  };
  window.addEventListener(key, notify);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(key, notify);
    window.removeEventListener('storage', storage);
  };
}
export function useWritingPreferences() {
  return useSyncExternalStore(subscribe, getWritingPreferences, getWritingPreferences);
}
