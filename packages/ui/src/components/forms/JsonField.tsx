import { useId, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { Textarea } from "../TextArea";

export type JsonFieldProps = Omit<
  ComponentPropsWithoutRef<typeof Textarea>,
  "value" | "defaultValue" | "error"
> & {
  value?: string;
  defaultValue?: string;
  invalidLabel?: string;
  /** Called only for valid drafts. Clearing an optional field yields undefined. */
  onParsed?: (value: unknown) => void;
};

function parse(text: string) {
  try {
    return { valid: true, value: text.trim() ? (JSON.parse(text) as unknown) : undefined };
  } catch {
    return { valid: false };
  }
}

/** Edit raw JSON inline, preserving malformed drafts and blocking invalid form submissions. */
export function JsonField({
  value,
  defaultValue = "",
  onChange,
  onParsed,
  invalidLabel = "Enter valid JSON.",
  ...props
}: JsonFieldProps) {
  const [draft, setDraft] = useState(defaultValue);
  const text = value ?? draft;
  const input = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();
  const invalid = !parse(text).valid || (!!props.required && !text.trim());
  const message = invalid && text.length ? invalidLabel : "";
  useLayoutEffect(() => {
    input.current?.setCustomValidity(message);
  }, [message]);
  return (
    <>
      <Textarea
        {...props}
        ref={input}
        value={text}
        error={!!message}
        aria-invalid={!!message}
        aria-describedby={
          [props["aria-describedby"], message && errorId].filter(Boolean).join(" ") || undefined
        }
        onChange={(event) => {
          const next = event.target.value;
          if (value === undefined) setDraft(next);
          onChange?.(event);
          const parsed = parse(next);
          if (parsed.valid && (!props.required || parsed.value !== undefined))
            onParsed?.(parsed.value);
        }}
      />
      {message && (
        <span id={errorId} role="alert" className="text-xs text-error">
          {message}
        </span>
      )}
    </>
  );
}
