import { languageForPath } from '../../../lib/missionChanges';
import type { DocumentKind } from '../../../lib/parseDocument';
import { previewFormat } from './previewFormat';

// Only formats with a text renderer can share a split with an editable buffer.
// Binary media and office documents keep their read-only viewer.
export function documentCapabilities(path: string | null) {
  const language = path ? languageForPath(path) : undefined;
  const format = path ? previewFormat(path) : undefined;
  const outline: DocumentKind | undefined =
    language === 'markdown' || language === 'yaml' || language === 'json' ? language : undefined;
  const preview =
    format?.type === 'markdown' || format?.type === 'table'
      ? format.type
      : format?.mime === 'image/svg+xml'
        ? ('svg' as const)
        : undefined;
  const prose = language === 'markdown' || (language === 'plaintext' && !format);
  return { outline, preview, prose };
}
