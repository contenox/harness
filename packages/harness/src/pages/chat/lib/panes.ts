import type { SearchLocation } from '../../../lib/workspaceReplace';

export type CanvasView = 'search' | 'diff' | 'browser';
export type PaneKind = 'terminal' | 'files' | CanvasView;

export function isCanvasView(pane: PaneKind | null): pane is CanvasView {
  return pane === 'diff' || pane === 'search' || pane === 'browser';
}

export interface PaneState {
  /** Primary selection. Chat and the terminal can be visible alongside it. */
  pane: PaneKind | null;
  views?: CanvasView[];
  assistant?: boolean;
  files: string[];
  activeFile: string | null;
  reveal?: SearchLocation;
  navigation?: 'files' | 'outline' | 'closed';
  terminalOpen?: boolean;
  maximized?: 'editor' | 'tools';
}

export const initialPaneState: PaneState = { pane: null, files: [], activeFile: null };

export type PaneAction =
  | { type: 'dockTerminal'; open: boolean }
  | { type: 'assistant'; open: boolean }
  | { type: 'closeView'; view: CanvasView }
  | { type: 'maximize'; part?: 'editor' | 'tools' }
  | { type: 'toggle'; pane: PaneKind }
  | { type: 'show'; pane: PaneKind }
  | { type: 'close' }
  | { type: 'navigate'; panel?: PaneState['navigation'] }
  | { type: 'openFile'; path: string; reveal?: SearchLocation }
  | { type: 'revealed' }
  | { type: 'closeFile'; path: string }
  | { type: 'focusFile'; path: string }
  | { type: 'movePath'; from: string; to: string }
  | { type: 'closeUnder'; path: string };

function under(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function paneReducer(state: PaneState, action: PaneAction): PaneState {
  switch (action.type) {
    case 'assistant':
      return state.assistant === action.open ? state : { ...state, assistant: action.open };
    case 'closeView': {
      if (!state.views?.includes(action.view)) return state;
      const views = state.views.filter(view => view !== action.view);
      const fallback = state.activeFile ? 'files' : (views.at(-1) ?? 'files');
      return { ...state, views, pane: state.pane === action.view ? fallback : state.pane };
    }
    case 'dockTerminal':
      return {
        ...state,
        terminalOpen: action.open,
        maximized: action.open && state.maximized === 'tools' ? 'tools' : undefined,
      };
    case 'maximize':
      return { ...state, maximized: action.part };
    case 'navigate':
      return { ...state, pane: 'files', navigation: action.panel };
    case 'toggle':
    case 'show': {
      const { pane } = action;
      if (state.pane === pane && state.maximized === 'tools')
        return { ...state, maximized: undefined };
      if (state.pane === pane) return action.type === 'toggle' ? { ...state, pane: null } : state;
      const next = {
        ...state,
        pane,
        maximized: state.maximized === 'tools' ? undefined : state.maximized,
      };
      if (isCanvasView(pane) && !state.views?.includes(pane))
        next.views = [...(state.views ?? []), pane];
      return next;
    }
    case 'close':
      return state.pane === null ? state : { ...state, pane: null };
    case 'revealed':
      return state.reveal ? { ...state, reveal: undefined } : state;
    case 'openFile': {
      const files = state.files.includes(action.path) ? state.files : [...state.files, action.path];
      // A temporary file browser on a small screen closes on selection.
      return {
        pane: 'files',
        files,
        activeFile: action.path,
        ...(action.reveal ? { reveal: action.reveal } : {}),
        ...(state.navigation === 'closed' ? { navigation: 'closed' } : {}),
        ...(state.views ? { views: state.views } : {}),
        ...(state.assistant ? { assistant: true } : {}),
        ...(state.terminalOpen ? { terminalOpen: true } : {}),
        ...(state.maximized === 'editor' ? { maximized: state.maximized } : {}),
      };
    }
    case 'closeFile': {
      const index = state.files.indexOf(action.path);
      if (index === -1) return state;
      const files = state.files.filter(p => p !== action.path);
      const activeFile =
        state.activeFile === action.path
          ? (files[Math.max(0, index - 1)] ?? null)
          : state.activeFile;
      return { ...state, files, activeFile };
    }
    case 'focusFile':
      if (
        !state.files.includes(action.path) ||
        (state.activeFile === action.path && state.pane === 'files')
      )
        return state;
      return {
        ...state,
        pane: 'files',
        activeFile: action.path,
        navigation: state.navigation === 'closed' ? 'closed' : undefined,
      };
    case 'movePath': {
      if (!state.files.some(p => under(p, action.from))) return state;
      const rename = (p: string) =>
        under(p, action.from) ? action.to + p.slice(action.from.length) : p;
      const files = [...new Set(state.files.map(rename))];
      return { ...state, files, activeFile: state.activeFile ? rename(state.activeFile) : null };
    }
    case 'closeUnder': {
      if (!state.files.some(p => under(p, action.path))) return state;
      const files = state.files.filter(p => !under(p, action.path));
      const activeFile =
        state.activeFile && under(state.activeFile, action.path)
          ? (files[files.length - 1] ?? null)
          : state.activeFile;
      return { ...state, files, activeFile };
    }
    default:
      return state;
  }
}

/** Per-tab pane states plus which tab the top-bar toggles act on. */
export interface PaneStoreState {
  activeKey: string;
  byKey: Readonly<Record<string, PaneState>>;
}

export function paneOf(store: PaneStoreState, key: string): PaneState {
  return store.byKey[key] ?? initialPaneState;
}

export function reduceStore(
  store: PaneStoreState,
  key: string,
  action: PaneAction,
): PaneStoreState {
  const current = paneOf(store, key);
  const next = paneReducer(current, action);
  if (next === current) return store;
  return { ...store, byKey: { ...store.byKey, [key]: next } };
}
