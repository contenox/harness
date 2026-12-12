import { useState, type Key, type ReactNode } from "react";
import { cn } from "../../utils";
import { Button } from "../Button";

export type CollectionFieldProps<T> = {
  label: string;
  items: readonly T[];
  onChange: (items: T[]) => void;
  createItem: () => T;
  renderItem: (item: T, update: (value: T) => void, index: number) => ReactNode;
  /** Provide stable identity if a parent may replace or reorder the collection. */
  getKey?: (item: T) => Key;
  labels?: { add?: string; remove?: string; up?: string; down?: string };
  disabled?: boolean;
  reorderable?: boolean;
  className?: string;
  rowClassName?: string;
};

function move<T>(items: readonly T[], from: number, to: number) {
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function CollectionField<T>({
  label,
  items,
  onChange,
  createItem,
  renderItem,
  getKey,
  labels,
  disabled,
  reorderable = true,
  className,
  rowClassName,
}: CollectionFieldProps<T>) {
  // Drafts without IDs need their own keys so nested input state travels with each row.
  const [keys, setKeys] = useState(() => items.map((_, index) => index));
  const [nextKey, setNextKey] = useState(items.length);
  if (!getKey && keys.length !== items.length) {
    setKeys(items.map((_, i) => keys[i] ?? nextKey + i));
    setNextKey(nextKey + items.length);
  }
  function reorder(from: number, to: number) {
    if (!getKey) setKeys(move(keys, from, to));
    onChange(move(items, from, to));
  }
  return (
    <fieldset
      disabled={disabled}
      className={cn("grid min-w-0 gap-3 rounded-lg border border-line p-3", className)}
    >
      <legend className="text-sm">{label}</legend>
      {items.map((item, index) => (
        <div
          key={getKey ? getKey(item) : keys[index]}
          className={cn("grid min-w-0 gap-2", rowClassName)}
        >
          {renderItem(
            item,
            (value) => onChange(items.map((old, i) => (i === index ? value : old))),
            index,
          )}
          <div className="flex flex-wrap gap-2">
            {reorderable && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={!index}
                  onClick={() => reorder(index, index - 1)}
                >
                  {labels?.up ?? "Move up"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={index === items.length - 1}
                  onClick={() => reorder(index, index + 1)}
                >
                  {labels?.down ?? "Move down"}
                </Button>
              </>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!getKey) setKeys(keys.filter((_, i) => i !== index));
                onChange(items.filter((_, i) => i !== index));
              }}
            >
              {labels?.remove ?? "Remove item"}
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          if (!getKey) {
            setKeys([...keys, nextKey]);
            setNextKey(nextKey + 1);
          }
          onChange([...items, createItem()]);
        }}
      >
        {labels?.add ?? "Add item"}
      </Button>
    </fieldset>
  );
}
