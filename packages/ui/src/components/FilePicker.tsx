import { useRef } from "react";
import { Button, type ButtonProps } from "./Button";

export type FilePickerProps = {
  label: string;
  inputLabel?: string;
  accept?: string;
  onPick: (file: File) => void;
  disabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
};

/** Pick one local file. Reset before notifying so the same file can be retried. */
export function FilePicker({
  label,
  inputLabel = label,
  accept,
  onPick,
  disabled,
  busy,
  busyLabel = "Working…",
  variant = "outline",
  size,
}: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={disabled || busy}
        aria-busy={!!busy}
        onClick={() => input.current?.click()}
      >
        {busy ? busyLabel : label}
      </Button>
      <input
        type="file"
        hidden
        ref={input}
        aria-label={inputLabel}
        accept={accept}
        disabled={disabled || busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
    </>
  );
}
