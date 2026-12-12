import { Button } from "../Button";
import { BookOpen, Columns2, ListTree, PencilLine } from "lucide-react";

export type DocumentView = "edit" | "split" | "preview";
export interface DocumentToolbarProps {
  labels: { outline: string; view: string; edit: string; split: string; preview: string };
  /** Omit for structured files with an outline but no rendered preview. */
  view?: DocumentView;
  canSplit?: boolean;
  onViewChange: (view: DocumentView) => void;
  outlineOpen?: boolean;
  onToggleOutline?: () => void;
  outlineShortcut?: string;
  previewShortcut?: string;
}

export function DocumentToolbar({
  labels,
  view,
  canSplit,
  onViewChange,
  outlineOpen = false,
  onToggleOutline,
  outlineShortcut,
  previewShortcut,
}: DocumentToolbarProps) {
  const viewControls = view && (
    <div
      role="group"
      aria-label={labels.view}
      className="bg-sidebar border-line flex items-center rounded-lg border p-0.5"
    >
      {(
        [
          ["edit", PencilLine, labels.edit],
          ["split", Columns2, labels.split],
          ["preview", BookOpen, labels.preview],
        ] as const
      ).map(([mode, Icon, label]) => {
        if (mode === "split" && !canSplit) return null;
        return (
          <Button
            key={mode}
            size="xs"
            variant="ghost"
            className={view === mode ? "bg-raised text-text shadow-sm" : "text-text-muted"}
            aria-pressed={view === mode}
            aria-label={label}
            title={
              mode === (canSplit ? "split" : "preview") && previewShortcut
                ? label + " (" + previewShortcut + ")"
                : label
            }
            onClick={() => onViewChange(mode)}
          >
            <Icon size={14} aria-hidden />
            <span className="hidden sm:inline">{label}</span>
          </Button>
        );
      })}
    </div>
  );

  return (
    <>
      {onToggleOutline && (
        <Button
          size="sm"
          variant={outlineOpen ? "secondary" : "ghost"}
          aria-pressed={outlineOpen}
          aria-label={labels.outline}
          title={outlineShortcut ? labels.outline + " (" + outlineShortcut + ")" : labels.outline}
          onClick={onToggleOutline}
        >
          <ListTree size={16} aria-hidden />
          <span className="hidden sm:inline">{labels.outline}</span>
        </Button>
      )}
      {viewControls}
    </>
  );
}
