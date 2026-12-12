import type { editor } from 'monaco-editor';
import { useMemo } from 'react';
import { useTheme } from './themeContext';

export const BEAM_MONACO_THEME_LIGHT = 'beam-light';
export const BEAM_MONACO_THEME_DARK = 'beam-dark';

// Monaco classifies Markdown headings and list markers as programming keywords.
// Match the app's foreground and muted text while keeping code fences tokenized.
function markdownRules(foreground: string, muted: string): editor.ITokenThemeRule[] {
  return [
    { token: 'keyword.md', foreground, fontStyle: 'bold' },
    { token: 'keyword.table.header.md', foreground, fontStyle: 'bold' },
    { token: 'keyword.table.left.md', foreground: muted },
    { token: 'keyword.table.middle.md', foreground: muted },
    { token: 'keyword.table.right.md', foreground: muted },
    { token: 'comment.md', foreground: muted },
    { token: 'string.md', foreground: muted },
    { token: 'string.link.md', foreground: muted, fontStyle: 'underline' },
    { token: 'variable.md', foreground: muted },
  ];
}

const beamLight: editor.IStandaloneThemeData = {
  base: 'vs',
  inherit: true,
  rules: markdownRules('2B2925', '6F6B63'),
  colors: {
    'editor.background': '#f8f9fa',
    'editor.foreground': '#2b2f33',
    'editorLineNumber.foreground': '#6c757d',
    'editorLineNumber.activeForeground': '#2b2f33',
    'editorCursor.foreground': '#2b2f33',
    'editor.selectionBackground': '#52525233',
    'editor.inactiveSelectionBackground': '#52525226',
    'editor.lineHighlightBackground': '#e9ecef',
    'editorLineNumber.background': '#f8f9fa',
    'editorIndentGuide.background': '#dee2e6',
    'editorIndentGuide.activeBackground': '#adb5bd',
    'editorWhitespace.foreground': '#ced4da',
    'scrollbarSlider.background': '#adb5bd80',
    'scrollbarSlider.hoverBackground': '#6c757d99',
    'scrollbarSlider.activeBackground': '#495057b3',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#dee2e6',
    'editorSuggestWidget.background': '#ffffff',
    'editorSuggestWidget.border': '#dee2e6',
    'editorSuggestWidget.selectedBackground': '#e6e4de',
    'editorSuggestWidget.selectedForeground': '#282722',
    'editorSuggestWidget.focusHighlightForeground': '#282722',
    'peekViewTitle.background': '#f1f3f5',
    'peekViewEditor.background': '#f8f9fa',
    'minimap.background': '#f8f9fa',
  },
};

const beamDark: editor.IStandaloneThemeData = {
  base: 'vs-dark',
  inherit: true,
  rules: markdownRules('ECECEC', 'A3A3A3'),
  colors: {
    'editor.background': '#0d0e10',
    'editor.foreground': '#e8eaed',
    'editorLineNumber.foreground': '#5f636b',
    'editorLineNumber.activeForeground': '#e8eaed',
    'editorCursor.foreground': '#e8eaed',
    'editor.selectionBackground': '#ededed33',
    'editor.inactiveSelectionBackground': '#ededed26',
    'editor.lineHighlightBackground': '#1a1c1f80',
    'editorLineNumber.background': '#0d0e10',
    'editorIndentGuide.background': '#24262a',
    'editorIndentGuide.activeBackground': '#4b4f56',
    'editorWhitespace.foreground': '#3b3e44',
    'scrollbarSlider.background': '#3b3e4480',
    'scrollbarSlider.hoverBackground': '#5f636b99',
    'scrollbarSlider.activeBackground': '#757980b3',
    'editorWidget.background': '#1a1c1f',
    'editorWidget.border': '#24262a',
    'editorSuggestWidget.background': '#1a1c1f',
    'editorSuggestWidget.border': '#24262a',
    'editorSuggestWidget.selectedBackground': '#3a403b',
    'editorSuggestWidget.selectedForeground': '#f4f3ef',
    'editorSuggestWidget.focusHighlightForeground': '#f4f3ef',
    'peekViewTitle.background': '#1a1c1f',
    'peekViewEditor.background': '#0d0e10',
    'minimap.background': '#0d0e10',
  },
};

type MonacoNS = typeof import('monaco-editor');

export function defineBeamMonacoThemes(monaco: MonacoNS): void {
  if (!monaco.languages.getLanguages().some(language => language.id === 'toml')) {
    monaco.languages.register({ id: 'toml', extensions: ['.toml'] });
    monaco.languages.setMonarchTokensProvider('toml', {
      tokenizer: {
        root: [
          [/^\s*\[.*?\]/, 'type.identifier'],
          [/#.*$/, 'comment'],
          [/"(?:\\.|[^"\\])*"|'[^']*'/, 'string'],
          [/\b(?:true|false)\b/, 'keyword'],
          [/[+-]?\b\d[\d_.:-]*\b/, 'number'],
          [/[\w.-]+(?=\s*=)/, 'key'],
        ],
      },
    });
  }
  monaco.editor.defineTheme(BEAM_MONACO_THEME_LIGHT, beamLight);
  monaco.editor.defineTheme(BEAM_MONACO_THEME_DARK, beamDark);
}

export function useMonacoAppTheme():
  | typeof BEAM_MONACO_THEME_LIGHT
  | typeof BEAM_MONACO_THEME_DARK {
  const { theme } = useTheme();
  return useMemo(
    () => (theme === 'dark' ? BEAM_MONACO_THEME_DARK : BEAM_MONACO_THEME_LIGHT),
    [theme],
  );
}
