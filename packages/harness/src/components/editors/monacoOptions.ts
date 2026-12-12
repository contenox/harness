import type { editor } from 'monaco-editor';

export const MONACO_READONLY_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  readOnly: true,
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontFamily: '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  renderWhitespace: 'selection',
  padding: { top: 8, bottom: 8 },
};

export function proseOptions(writing: boolean): editor.IStandaloneEditorConstructionOptions {
  // Explicit defaults restore the existing source editor when switching layouts in place.
  return {
    wordWrap: 'on',
    fontFamily: writing ? '"Geist", system-ui, sans-serif' : MONACO_READONLY_OPTIONS.fontFamily,
    fontSize: writing ? 16 : 14,
    lineHeight: writing ? 27 : 0,
    lineNumbers: writing ? 'off' : 'on',
    lineDecorationsWidth: writing ? 0 : 10,
    folding: !writing,
    renderLineHighlight: writing ? 'none' : 'line',
    padding: writing ? { top: 30, bottom: 40 } : MONACO_READONLY_OPTIONS.padding,
    guides: { indentation: !writing },
    overviewRulerLanes: writing ? 0 : 3,
    overviewRulerBorder: !writing,
    hideCursorInOverviewRuler: writing,
    stickyScroll: { enabled: !writing },
    wrappingStrategy: writing ? 'advanced' : 'simple',
  };
}
