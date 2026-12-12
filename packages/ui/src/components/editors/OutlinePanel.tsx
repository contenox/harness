import { ChevronRight, ListTree, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconButton } from "../IconButton";
import { outlineRows, outlineSectionAt, type OutlineEntry } from "./outline";

export interface OutlinePanelProps {
  entries: readonly OutlineEntry[];
  position?: { line: number; column?: number };
  labels: {
    title: string;
    filter: string;
    close: string;
    expand: string;
    collapse: string;
    empty: string;
  };
  compact?: boolean;
  docked?: boolean;
  onClose: () => void;
  onSelect: (entry: OutlineEntry) => void;
}

export function OutlinePanel({
  entries,
  position,
  compact,
  docked,
  labels,
  onClose,
  onSelect,
}: OutlinePanelProps) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const needle = query.trim().toLocaleLowerCase();
  const rows = useMemo(() => outlineRows(entries, needle, collapsed), [entries, needle, collapsed]);
  const visible = useMemo(() => rows.map((row) => row.entry), [rows]);
  const active = position && outlineSectionAt(visible, position.line, position.column);
  const panel = useRef<HTMLElement>(null);
  const filter = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!docked) filter.current?.focus({ preventScroll: true });
  }, [docked]);
  useEffect(() => {
    if (!needle && !panel.current?.contains(document.activeElement)) {
      panel.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    }
  }, [active, needle]);

  function fold(key: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  return (
    <nav
      ref={panel}
      aria-label={labels.title}
      className={
        "bg-sidebar border-line flex min-h-0 flex-col " +
        (compact ? "absolute inset-0 z-30" : docked ? "h-full w-full" : "w-60 shrink-0 border-r")
      }
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Enter") return;
        const items = Array.from(
          panel.current?.querySelectorAll<HTMLButtonElement>("[data-section]") ?? [],
        );
        const index = items.findIndex((item) => item === event.target);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const item = index + (event.key === "ArrowDown" ? 1 : -1);
          if (item < 0) filter.current?.focus();
          else items[item]?.focus();
        }
        if (event.target === filter.current && event.key === "Enter" && rows[0]) {
          event.preventDefault();
          onSelect(rows[0].entry);
        }
      }}
    >
      <div className="border-line mb-2 flex h-10 shrink-0 items-center gap-2 border-b px-3 text-[13px] font-medium">
        <ListTree size={16} aria-hidden />
        <span className="flex-1">{labels.title}</span>
        <IconButton size="xs" label={labels.close} onClick={onClose}>
          <X size={14} />
        </IconButton>
      </div>
      <input
        type="search"
        ref={filter}
        aria-label={labels.filter}
        placeholder={labels.filter}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="border-line-strong bg-app mx-3 mb-2 rounded-md border px-2 py-1.5 text-[13px] focus-visible:outline-1 focus-visible:outline-current"
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {!rows.length && <p className="text-text-muted px-2 py-2 text-xs">{labels.empty} </p>}
        {rows.map(({ key, entry, branch, folded, indent }) => (
          <div
            key={key}
            className={
              "hover:bg-hover flex items-start rounded-md text-[13px] " +
              (active === entry ? "bg-selected font-medium" : "")
            }
            style={{ paddingLeft: Math.min(indent, 7) * 12 }}
          >
            {branch && !needle ? (
              <button
                type="button"
                className="hover:bg-selected mt-0.5 shrink-0 rounded p-1"
                aria-label={(folded ? labels.expand : labels.collapse) + " " + entry.title}
                aria-expanded={!folded}
                onClick={() => fold(key)}
              >
                <ChevronRight className={folded ? "" : "rotate-90"} size={14} />
              </button>
            ) : (
              <span className="w-[22px] shrink-0" />
            )}
            <button
              type="button"
              data-section={entry.line}
              aria-current={active === entry ? "location" : undefined}
              className="min-w-0 flex-1 rounded py-1.5 pr-2 text-left leading-snug break-words"
              onClick={() => onSelect(entry)}
              onKeyDown={(event) => {
                if (branch && !needle && event.key === (folded ? "ArrowRight" : "ArrowLeft")) {
                  event.preventDefault();
                  fold(key);
                }
              }}
            >
              {entry.title}
            </button>
          </div>
        ))}
      </div>
    </nav>
  );
}
