import type { Meta, StoryObj } from "@storybook/react-vite";
import { Filter, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { FileExplorer, type FileExplorerProps } from "./FileExplorer";
import { ExplorerTree } from "./ExplorerTree";
import { projectLabels, workspaceFiles } from "./workspaceFixtures";

function InteractiveExplorer(props: FileExplorerProps) {
  const [expanded, setExpanded] = useState(props.expanded);
  const [filter, setFilter] = useState(false);
  const [agent, setAgent] = useState(false);
  return (
    <div className="border-line h-96 w-60 border">
      <FileExplorer
        {...props}
        expanded={expanded}
        onExpandedChange={(open) => {
          setExpanded(open);
          props.onExpandedChange(open);
        }}
        options={[
          {
            id: "filter",
            label: "Filter files",
            icon: <Filter size={14} />,
            checked: filter,
            onToggle: () => setFilter(!filter),
            content: <input className="mx-2 border" aria-label="File filter" />,
          },
          {
            id: "agent",
            label: "Agent view",
            icon: <ShieldCheck size={14} />,
            checked: agent,
            onToggle: () => setAgent(!agent),
            content: <span className="px-3 text-xs">Read and write permissions</span>,
          },
        ]}
      />
    </div>
  );
}

const meta: Meta<typeof FileExplorer> = {
  title: "Workspace/FileExplorer",
  component: FileExplorer,
  render: (args) => <InteractiveExplorer {...args} />,
  args: {
    title: "Workspace",
    name: "Contenox Scratchpad",
    path: "/workspace/Contenox Scratchpad",
    labels: projectLabels,
    expanded: true,
    onExpandedChange: fn(),
    onNewFile: fn(),
    onNewFolder: fn(),
    onRefresh: fn(),
    children: (
      <ExplorerTree aria-label="Project files" nodes={workspaceFiles} selectedId="release.mdx" />
    ),
  },
};
export default meta;
type Story = StoryObj<typeof FileExplorer>;

export const ProjectActions: Story = {
  globals: { theme: "light" },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = (name: string) => canvas.getByRole("button", { name });
    const root = button(projectLabels.root);
    const tree = canvas.getByRole("tree");
    const region = canvasElement.ownerDocument.getElementById(root.getAttribute("aria-controls")!);
    await expect(region).toContainElement(tree);
    root.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(tree).not.toBeVisible();
    await userEvent.keyboard("{ArrowRight}");
    await expect(tree).toBeVisible();
    await expect(args.onExpandedChange).toHaveBeenLastCalledWith(true);
    for (const [label, action] of [
      [projectLabels.newFile, args.onNewFile],
      [projectLabels.newFolder, args.onNewFolder],
      [projectLabels.refresh, args.onRefresh],
    ] as const) {
      const control = button(label);
      const rect = control.getBoundingClientRect();
      const bounds = root.getBoundingClientRect();
      await expect(Math.abs(rect.y + rect.height / 2 - bounds.y - bounds.height / 2)).toBeLessThan(
        2,
      );
      await userEvent.click(control);
      await expect(action).toHaveBeenCalledOnce();
    }
  },
};

export const KeyboardMenu: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const menu = canvas.getByRole("button", { name: projectLabels.more });
    menu.focus();
    await userEvent.keyboard("{ArrowDown}");
    const filter = await body.findByRole("menuitemcheckbox", { name: "Filter files" });
    await waitFor(() => expect(filter).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(menu).toHaveFocus();
    await expect(canvas.getByRole("textbox", { name: "File filter" })).toBeVisible();
    await userEvent.click(menu);
    await expect(body.getByRole("menuitemcheckbox", { name: "Filter files" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await userEvent.click(body.getByRole("menuitemcheckbox", { name: "Agent view" }));
    await expect(canvas.getByText("Read and write permissions")).toBeVisible();
    await expect(body.queryByRole("menu")).toBeNull();
  },
};

export const LongProjectName: Story = {
  args: {
    name: "Redaktionsplanung für die Entwicklerdokumentation",
    path: "/Dokumente/Redaktionsplanung für die Entwicklerdokumentation",
    labels: {
      ...projectLabels,
      root: "Dateien in Redaktionsplanung für die Entwicklerdokumentation",
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const root = canvas.getByRole("button", { name: args.labels.root });
    await expect(root).toHaveAttribute("title", args.path);
    await expect(root.getBoundingClientRect().right).toBeLessThanOrEqual(
      canvas.getByRole("button", { name: projectLabels.newFile }).getBoundingClientRect().left,
    );
    await expect(root.parentElement!.scrollWidth).toBeLessThanOrEqual(
      root.parentElement!.clientWidth,
    );
  },
};

export const EmptyReadOnly: Story = {
  args: {
    onNewFile: undefined,
    onNewFolder: undefined,
    children: <p className="p-3 text-sm">This folder is empty.</p>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("This folder is empty.")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: projectLabels.newFile })).toBeNull();
    await expect(canvas.getByRole("button", { name: projectLabels.refresh })).toBeVisible();
  },
};
