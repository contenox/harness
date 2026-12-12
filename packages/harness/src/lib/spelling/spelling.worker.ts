import nspell from 'nspell';
import deAff from '../../../node_modules/dictionary-de/index.aff?no-inline&url';
import deDic from '../../../node_modules/dictionary-de/index.dic?no-inline&url';
import enAff from '../../../node_modules/dictionary-en/index.aff?no-inline&url';
import enDic from '../../../node_modules/dictionary-en/index.dic?no-inline&url';
import frAff from '../../../node_modules/dictionary-fr/index.aff?no-inline&url';
import frDic from '../../../node_modules/dictionary-fr/index.dic?no-inline&url';
import type { WritingLanguage } from '../writingPreferences';
import type { WorkerRequest, WorkerResponse } from './protocol';
import { spellingIssues } from './text';

const assets = { en: [enAff, enDic], de: [deAff, deDic], fr: [frAff, frDic] };
const dictionaries = new Map<WritingLanguage, Promise<ReturnType<typeof nspell>>>();
async function loadAsset(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Dictionary unavailable');
  return response.text();
}
function load(language: WritingLanguage) {
  let dictionary = dictionaries.get(language);
  if (!dictionary) {
    dictionary = Promise.all(assets[language].map(loadAsset))
      .then(([aff, dic]) => nspell(aff, dic))
      .catch(error => {
        dictionaries.delete(language);
        throw error;
      });
    dictionaries.set(language, dictionary);
  }
  return dictionary;
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  const { id } = data;
  let reply: WorkerResponse;
  try {
    const checkers = await Promise.all(data.languages.map(load));
    if (data.kind === 'suggest') {
      // Interleave suggestions so each selected dictionary gets a place in the menu.
      const lists = checkers.map(checker =>
        checker.suggest(data.word.normalize('NFC')).slice(0, 5),
      );
      const suggestions = new Set<string>();
      for (let i = 0; i < 5; i++) for (const list of lists) if (list[i]) suggestions.add(list[i]);
      reply = { id, kind: 'suggest', suggestions: [...suggestions].slice(0, 8) };
    } else {
      const personal = new Set(
        data.words.map(w => w.normalize('NFC').replace(/’/g, "'").toLowerCase()),
      );
      const checked = new Map<string, boolean>();
      const issues = spellingIssues(data.lines, data.markdown, word => {
        const normalized = word.normalize('NFC').replace(/’/g, "'");
        if (personal.has(normalized.toLowerCase())) return true;
        if (!checked.has(normalized))
          checked.set(
            normalized,
            checkers.some(c => c.correct(normalized)),
          );
        return checked.get(normalized)!;
      });
      reply = { id, kind: 'check', issues };
    }
  } catch {
    reply = { id, kind: 'error' };
  }
  self.postMessage(reply);
};
