import { useRef, useState } from "react";
import { FilePlus, FolderPlus, MoreHorizontal, TextCursorInput, Trash2 } from "lucide-react";
import { Dropdown, DropdownItem } from "./Dropdown";
import { IconButton } from "./IconButton";
import { FileTree, type FileTreeNode, type FileTreeProps } from "./FileTree";

export type ExplorerAction = "open" | "copyPath" | "newFile" | "newFolder" | "rename" | "delete";
interface EntryMenu {
  label: (name: string) => string;
  labels: Record<ExplorerAction, string>;
  onAction: (action: ExplorerAction, node: FileTreeNode) => void;
}

export interface ExplorerTreeProps extends Omit<
  FileTreeProps,
  "renderActions" | "onNodeContextMenu" | "directoryClickMode"
> {
  /** Omit for read-only lists such as filtered results. */
  menu?: EntryMenu;
}

const icons: Partial<Record<ExplorerAction, typeof FilePlus>> = {
  newFile: FilePlus,
  newFolder: FolderPlus,
  rename: TextCursorInput,
  delete: Trash2,
};
const fileActions: ExplorerAction[] = ["open", "copyPath", "rename", "delete"];
const folderActions: ExplorerAction[] = ["copyPath", "newFile", "newFolder", "rename", "delete"];

function EntryActions({
  node,
  menu,
  open,
  onToggle,
}: {
  node: FileTreeNode;
  menu: EntryMenu;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const label = menu.label(node.name);
  return (
    <Dropdown
      align="end"
      className="flex"
      isOpen={open}
      onToggle={onToggle}
      contentClassName="min-w-[10rem]"
      trigger={
        <IconButton ref={trigger} label={label} size="xs" noTooltip>
          <MoreHorizontal className="size-3.5" aria-hidden />
        </IconButton>
      }
    >
      <div role="menu" aria-label={label}>
        {(node.isDirectory ? folderActions : fileActions).map((action) => {
          const Icon = icons[action];
          return (
            <DropdownItem
              key={action}
              icon={Icon && <Icon className="size-3.5" aria-hidden />}
              danger={action === "delete"}
              onClick={() => {
                onToggle(false);
                trigger.current?.focus();
                menu.onAction(action, node);
              }}
            >
              {menu.labels[action]}
            </DropdownItem>
          );
        })}
      </div>
    </Dropdown>
  );
}

/** Right click and the row's overflow button open the same action menu. */
export function ExplorerTree({ menu, ...tree }: ExplorerTreeProps) {
  const [menuId, setMenuId] = useState<string | null>(null);
  return (
    <FileTree
      initialDepth={1}
      {...tree}
      onNodeContextMenu={menu && ((node) => setMenuId(node.id))}
      renderActions={
        menu &&
        ((node) => (
          <EntryActions
            node={node}
            menu={menu}
            open={menuId === node.id}
            onToggle={(open) => setMenuId(open ? node.id : null)}
          />
        ))
      }
    />
  );
}
