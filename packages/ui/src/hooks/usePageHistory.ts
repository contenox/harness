import { useState, useCallback } from "react";

/** Follow cursors or offsets supplied by the server, including irregular pages. */
export function usePageHistory<T>(initial: T) {
  const [history, setHistory] = useState([initial]);
  const next = useCallback((position: T) => setHistory((pages) => [...pages, position]), []);
  const previous = useCallback(
    () => setHistory((pages) => (pages.length > 1 ? pages.slice(0, -1) : pages)),
    [],
  );
  const reset = useCallback(() => setHistory([initial]), [initial]);
  return {
    position: history[history.length - 1]!,
    hasPrevious: history.length > 1,
    next,
    previous,
    reset,
  };
}
