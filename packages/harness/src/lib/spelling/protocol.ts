import type { WritingLanguage } from '../writingPreferences';
import type { SpellingIssue, SpellingLine } from './text';

export type SpellingRequest =
  | {
      kind: 'check';
      languages: WritingLanguage[];
      lines: SpellingLine[];
      markdown: boolean;
      words: string[];
    }
  | { kind: 'suggest'; languages: WritingLanguage[]; word: string };
export type SpellingReply =
  | { kind: 'check'; issues: SpellingIssue[] }
  | { kind: 'suggest'; suggestions: string[] };
export type WorkerRequest = SpellingRequest & { id: number };
export type WorkerResponse = (SpellingReply | { kind: 'error' }) & { id: number };
