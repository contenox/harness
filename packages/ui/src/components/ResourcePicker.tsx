import type { Key, ReactNode } from "react";
import { cn } from "../utils";
import { Button } from "./Button";
import { Input } from "./Input";
import { ResourceState, type ResourceStateProps } from "./ResourceState";

/** Keep focus on the query while the results page is replaced or reset. */
export function ResourceSearch({
  label,
  query,
  onQueryChange,
  placeholder,
  id,
}: {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  placeholder?: string;
  id?: string;
}) {
  return (
    <Input
      id={id}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={query}
      onChange={(event) => onQueryChange(event.target.value)}
    />
  );
}

export type ResourcePickerProps<T> = Omit<ResourceStateProps, "children" | "empty"> & {
  items: readonly T[];
  getKey: (item: T) => Key;
  getLabel: (item: T) => string;
  onPick: (item: T) => void;
  renderDetails?: (item: T) => ReactNode;
  /** A separate action next to the details. Otherwise the item name is the button. */
  actionLabel?: string;
  disabled?: boolean;
  pagination?: ReactNode;
  className?: string;
};

/** Controlled results for a search, with a slot for cursor or offset pagination. */
export function ResourcePicker<T>({
  items,
  getKey,
  getLabel,
  onPick,
  renderDetails,
  actionLabel,
  disabled,
  pagination,
  className,
  ...state
}: ResourcePickerProps<T>) {
  return (
    <ResourceState {...state} empty={!items.length}>
      <ul className={cn("grid list-none divide-y divide-line", className)}>
        {items.map((item) => {
          const label = getLabel(item);
          const button = (
            <Button
              type="button"
              variant={actionLabel ? "outline" : "ghost"}
              size="sm"
              disabled={disabled}
              aria-label={label}
              onClick={() => onPick(item)}
            >
              {actionLabel ?? label}
            </Button>
          );
          return (
            <li
              key={getKey(item)}
              className={
                actionLabel
                  ? "flex items-center justify-between gap-3 py-2"
                  : "grid justify-items-start gap-1 py-1"
              }
            >
              {!actionLabel && button}
              {renderDetails?.(item)}
              {actionLabel && button}
            </li>
          );
        })}
      </ul>
      {pagination}
    </ResourceState>
  );
}
