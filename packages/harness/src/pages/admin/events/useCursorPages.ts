import { usePageHistory } from '@contenox/ui';

export function useCursorPages() {
  const { position: cursor, previous, next, reset } = usePageHistory('');
  return { cursor, previous, next, reset };
}
