import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  searchLocation,
  type SearchLocation,
  type SearchResults,
} from '../../../lib/workspaceReplace';

interface SearchMatchesProps {
  results: SearchResults;
  onOpenFile: (path: string, reveal?: SearchLocation) => void;
}

export const SearchMatches = memo(function SearchMatches({
  results,
  onOpenFile,
}: SearchMatchesProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3 text-xs" aria-label={t('replace.results')}>
      <p role="status" className="text-text-muted">
        {results.files.length === 0
          ? t('replace.no_matches')
          : t('replace.summary', {
              matches: t('replace.matches', { count: results.totalMatches }),
              count: results.files.length,
            })}
        {results.truncated && ' ' + t('replace.truncated')}
      </p>
      {results.files.map(file => (
        <div key={file.path}>
          <h3 className="mb-1 truncate font-medium" title={file.path}>
            {file.path}
          </h3>
          {file.hunks.map(hunk => {
            const text = hunk.before.join('\n');
            // Older runtimes provide line numbers without exact match ranges.
            const ranges = hunk.ranges ?? [{ start: 0, end: 0 }];
            return ranges.map(({ start, end }) => (
              <button
                type="button"
                className="hover:bg-hover flex w-full items-baseline gap-3 rounded px-2 py-1 text-left"
                key={hunk.line + '-' + start}
                onClick={() =>
                  onOpenFile(file.path, searchLocation(file, hunk.line, text, start, end))
                }>
                <span className="text-text-muted min-w-6 text-right tabular-nums">{hunk.line}</span>
                <span className="min-w-0 break-all whitespace-pre-wrap">
                  {start > 65 ? '…' : ''}
                  {text.slice(Math.max(start - 65, 0), start)}
                  <mark className="bg-selected text-text font-semibold">
                    {text.slice(start, Math.min(end, start + 120))}
                    {end - start > 120 && '…'}
                  </mark>
                  {text.slice(end, end + 90)}
                  {text.length > end + 90 && '…'}
                </span>
              </button>
            ));
          })}
          {file.hunksTruncated && <p className="text-text-muted">{t('replace.truncated')}</p>}
        </div>
      ))}
    </section>
  );
});
