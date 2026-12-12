import { Button, Checkbox } from '@contenox/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import deLicense from '../../../node_modules/dictionary-de/license?raw';
import enLicense from '../../../node_modules/dictionary-en/license?raw';
import frLicense from '../../../node_modules/dictionary-fr/license?raw';
import {
  languages,
  updateWritingPreferences,
  useWritingPreferences,
} from '../../lib/writingPreferences';

export function SpellingControls() {
  const { t } = useTranslation();
  const prefs = useWritingPreferences();
  const [draft, setDraft] = useState<string | null>(null);
  const licenses = { en: enLicense, de: deLicense, fr: frLicense };
  return (
    <div className="space-y-3 text-sm">
      <Checkbox
        label={t('writing.check')}
        checked={prefs.spelling}
        onChange={e => updateWritingPreferences({ spelling: e.target.checked })}
      />
      <p className="text-text-muted">{t('writing.scope')}</p>
      <fieldset className="space-y-2">
        <legend className="font-medium">{t('writing.languages')}</legend>
        <div className="flex flex-wrap gap-4">
          {languages.map(lang => {
            const checked = prefs.languages.includes(lang);
            return (
              <Checkbox
                key={lang}
                label={t(`writing.${lang}`)}
                checked={checked}
                disabled={checked && prefs.languages.length === 1}
                onChange={() =>
                  updateWritingPreferences({
                    languages: checked
                      ? prefs.languages.filter(l => l !== lang)
                      : [...prefs.languages, lang],
                  })
                }
              />
            );
          })}
        </div>
        <p className="text-text-muted text-xs">{t('writing.languageHelp')}</p>
      </fieldset>
      <Checkbox
        label={t('writing.allFiles')}
        checked={prefs.allFiles}
        onChange={e => updateWritingPreferences({ allFiles: e.target.checked })}
      />
      <p className="text-text-muted text-xs">{t('writing.fixes')}</p>
      <label className="flex flex-col gap-1">
        <span className="font-medium">{t('writing.dictionary')}</span>
        <textarea
          className="border-line-strong bg-raised rounded border px-2 py-1"
          rows={3}
          aria-label={t('writing.dictionary')}
          value={draft ?? prefs.words.join('\n')}
          onChange={e => setDraft(e.target.value)}
        />
        <span className="text-text-muted text-xs">{t('writing.wordsHelp')}</span>
      </label>
      {draft !== null && (
        <Button
          size="sm"
          onClick={() => {
            updateWritingPreferences({ words: draft.split(/\r?\n/) });
            setDraft(null);
          }}>
          {t('writing.saveWords')}
        </Button>
      )}
      <details className="text-text-muted text-xs">
        <summary className="cursor-pointer">{t('writing.licenses')}</summary>
        {languages.map(lang => (
          <details key={lang} className="ml-3">
            <summary>{t(`writing.${lang}`)}</summary>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap">{licenses[lang]}</pre>
          </details>
        ))}
      </details>
    </div>
  );
}
