import { useState, type ComponentProps } from "react";
import { Button } from "../Button";
import { FormField } from "../FormField";
import { Input } from "../Input";
import { Select } from "../Select";

export type DateRange = { start: string; end: string };
export type TimeRangePickerProps = {
  label: string;
  value: string;
  options: ComponentProps<typeof Select>["options"];
  onChange: (preset: string) => void;
  hideLabel?: boolean;
  /** ISO calendar dates. The application defines the time zone and converts boundaries. */
  custom?: {
    value: string;
    min?: string;
    max?: string;
    initial: DateRange;
    onApply: (range: DateRange) => void;
    startLabel?: string;
    endLabel?: string;
    applyLabel?: string;
  };
};

/** Presets take effect immediately. Custom date drafts are submitted explicitly. */
export function TimeRangePicker({
  label,
  options,
  value,
  onChange,
  custom,
  hideLabel,
}: TimeRangePickerProps) {
  const select = (
    <Select
      value={value}
      aria-label={label}
      options={options}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  return (
    <>
      {hideLabel ? select : <FormField label={label}>{select}</FormField>}
      {custom && value === custom.value && <DateFields {...custom} />}
    </>
  );
}

function DateFields({
  initial,
  min,
  max,
  startLabel = "Start date",
  endLabel = "End date",
  applyLabel = "Apply",
  onApply,
}: NonNullable<TimeRangePickerProps["custom"]>) {
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onApply({ start, end });
      }}
    >
      <FormField label={startLabel}>
        <Input
          type="date"
          min={min}
          max={max}
          value={start}
          required
          onChange={(event) => setStart(event.target.value)}
        />
      </FormField>
      <FormField label={endLabel}>
        <Input
          type="date"
          min={start || min}
          max={max}
          value={end}
          required
          onChange={(event) => setEnd(event.target.value)}
        />
      </FormField>
      <Button type="submit">{applyLabel}</Button>
    </form>
  );
}
