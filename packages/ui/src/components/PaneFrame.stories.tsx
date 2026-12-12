import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { PaneFrame } from "./PaneFrame";
import { FileExplorer } from "./FileExplorer";
import { ExplorerTree } from "./ExplorerTree";
import { Tabs } from "./Tabs";
import { DocumentToolbar, type DocumentView } from "./editors/DocumentToolbar";
import { projectLabels, viewLabels, workspaceFiles } from "./workspaceFixtures";

const meta: Meta<typeof PaneFrame> = { title: "Layout/PaneFrame", component: PaneFrame };
export default meta;
type Story = StoryObj<typeof PaneFrame>;

export const Closable: Story = {
  args: { title: "Search", closeLabel: "Close search", onClose: fn(), children: "No matches" },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Close search" }));
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

function AdjacentPanes() {
  const [expanded, setExpanded] = useState(true);
  const [file, setFile] = useState("release.mdx");
  const [view, setView] = useState<DocumentView>("split");
  const docs = workspaceFiles.filter((node) => !node.isDirectory);
  return (
    <div className="flex flex-col gap-px bg-line lg:h-96 lg:flex-row">
      <div className="h-60 lg:h-full lg:w-60 lg:shrink-0">
        <FileExplorer
          title="Workspace"
          name="Contenox Scratchpad"
          path="/work/Contenox Scratchpad"
          labels={projectLabels}
          expanded={expanded}
          onExpandedChange={setExpanded}
        >
          <ExplorerTree
            aria-label="Project files"
            nodes={docs}
            selectedId={file}
            onNodeSelect={(node) => setFile(node.id)}
          />
        </FileExplorer>
      </div>
      <PaneFrame
        className="h-60 lg:h-full lg:flex-1"
        tabs={
          <Tabs
            tabs={docs.map((node) => ({ id: node.id, label: node.name }))}
            activeTab={file}
            onTabChange={setFile}
          />
        }
        actions={
          file === "release.mdx" && (
            <DocumentToolbar labels={viewLabels} canSplit view={view} onViewChange={setView} />
          )
        }
      >
        <div role="tabpanel" id={"panel-" + file} aria-labelledby={"tab-" + file}>
          {file === "release.mdx" ? "Release notes" : file}
        </div>
      </PaneFrame>
    </div>
  );
}

export const Workspace: Story = {
  render: () => <AdjacentPanes />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText("Workspace");
    const tab = canvas.getByRole("tab", { name: "Release notes.mdx", selected: true });
    const center = (el: HTMLElement) => {
      const box = el.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    if (window.innerWidth >= 1024)
      await expect(Math.abs(center(title) - center(tab))).toBeLessThan(2);
    else await expect(center(title)).toBeLessThan(center(tab));
    await userEvent.click(canvas.getByRole("button", { name: "Schedule.yaml" }));
    await expect(canvas.getByRole("tab", { name: "Schedule.yaml", selected: true })).toBeVisible();
    await userEvent.click(tab);
    await expect(
      canvas.getByRole("treeitem", { name: "Release notes.mdx", selected: true }),
    ).toBeVisible();
  },
};
