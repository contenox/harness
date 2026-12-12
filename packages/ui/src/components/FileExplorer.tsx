import { Fragment, useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight, FilePlus, FolderPlus, MoreHorizontal, RefreshCw } from "lucide-react";
import { Dropdown, DropdownItem } from "./Dropdown";
import { IconButton } from "./IconButton";
import { PaneFrame } from "./PaneFrame";

export interface ExplorerOption {
  id: string;
  label: string;
  icon?: ReactNode;
  checked: boolean;
  onToggle: () => void;
  /** Controls or legend to show above the files when this option is enabled. */
  content?: ReactNode;
}

export interface FileExplorerProps {
  title: string;
  tabs?: ReactNode;
  name: string;
  path: string;
  labels: {
    root: string;
    more: string;
    newFile: string;
    newFolder: string;
    refresh: string;
  };
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onNewFile?: () => void;
  onNewFolder?: () => void;
  onRefresh?: () => void;
  options?: readonly ExplorerOption[];
  /** A tree, loading message or empty state. Stays mounted while the root is collapsed. */
  children: ReactNode;
}

function ExplorerOptions({
  label,
  options,
}: {
  label: string;
  options: readonly ExplorerOption[];
}) {
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  return (
    <Dropdown
      align="end"
      className="flex"
      isOpen={open}
      onToggle={setOpen}
      contentClassName="min-w-[11rem]"
      trigger={
        <IconButton
          ref={more}
          size="xs"
          label={label}
          noTooltip
          title={label}
          className={open || options.some((option) => option.checked) ? "bg-selected" : undefined}
        >
          <MoreHorizontal className="size-4" aria-hidden />
        </IconButton>
      }
    >
      <div role="menu" aria-label={label}>
        {options.map((option) => (
          <DropdownItem
            key={option.id}
            role="menuitemcheckbox"
            aria-checked={option.checked}
            selected={option.checked}
            icon={option.icon}
            onClick={() => {
              setOpen(false);
              more.current?.focus();
              option.onToggle();
            }}
          >
            {option.label}
          </DropdownItem>
        ))}
      </div>
    </Dropdown>
  );
}

/** Keeps pane actions, project actions and the scrolling file list on separate levels. */
export function FileExplorer({
  title,
  tabs,
  name,
  path,
  labels,
  expanded,
  onExpandedChange,
  onNewFile,
  onNewFolder,
  onRefresh,
  options = [],
  children,
}: FileExplorerProps) {
  const treeId = useId();
  return (
    <PaneFrame
      flush
      className="border-l-0"
      bodyClassName="flex flex-col overflow-hidden"
      title={title}
      tabs={tabs}
      actions={options.length > 0 && <ExplorerOptions label={labels.more} options={options} />}
    >
      <div className="flex min-h-7 shrink-0 items-center gap-0.5 px-2">
        <button
          type="button"
          title={path}
          aria-label={labels.root}
          aria-controls={treeId}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-1 py-1 text-left text-xs font-semibold"
          onClick={() => onExpandedChange(!expanded)}
          onKeyDown={(event) => {
            if (event.key === (expanded ? "ArrowLeft" : "ArrowRight")) {
              event.preventDefault();
              onExpandedChange(!expanded);
            }
          }}
        >
          <ChevronRight
            className={"text-text-muted size-3.5 shrink-0 " + (expanded ? "rotate-90" : "")}
            aria-hidden
          />
          <span className="line-clamp-2 [overflow-wrap:anywhere]">{name}</span>
        </button>
        {onNewFile && (
          <IconButton size="xs" label={labels.newFile} onClick={onNewFile}>
            <FilePlus className="size-3.5" aria-hidden />
          </IconButton>
        )}
        {onNewFolder && (
          <IconButton size="xs" label={labels.newFolder} onClick={onNewFolder}>
            <FolderPlus className="size-3.5" aria-hidden />
          </IconButton>
        )}
        {onRefresh && (
          <IconButton size="xs" label={labels.refresh} onClick={onRefresh}>
            <RefreshCw className="size-3.5" aria-hidden />
          </IconButton>
        )}
      </div>
      {options.map(
        (option) =>
          option.checked && option.content && <Fragment key={option.id}>{option.content}</Fragment>,
      )}
      <div id={treeId} hidden={!expanded} className="min-h-0 flex-1 overflow-y-auto pb-2">
        {children}
      </div>
    </PaneFrame>
  );
}
