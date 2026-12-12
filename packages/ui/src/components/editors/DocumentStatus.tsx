import { Button } from "../Button";

export interface DocumentStatusProps {
  countLabel: string;
  labels: { saved: string; unsaved: string; saving: string; save: string };
  state: "saved" | "unsaved" | "saving";
  saveDisabled?: boolean;
  onSave: () => void;
  toggleView?: { label: string; onClick: () => void };
}

export function DocumentStatus({
  countLabel,
  labels,
  state,
  saveDisabled,
  onSave,
  toggleView,
}: DocumentStatusProps) {
  return (
    <div className="text-text-muted ml-auto flex shrink-0 items-center gap-3 px-2 text-xs">
      <span>{countLabel}</span>
      <span>{labels[state]}</span>
      {toggleView && (
        <Button size="xs" variant="ghost" onClick={toggleView.onClick}>
          {toggleView.label}
        </Button>
      )}
      <Button
        type="button"
        size="xs"
        variant={state === "unsaved" ? "primary" : "ghost"}
        disabled={state !== "unsaved" || saveDisabled}
        onClick={onSave}
      >
        {labels.save}
      </Button>
    </div>
  );
}
