import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { ExplorerTree } from "./ExplorerTree";
import { workspaceFiles } from "./workspaceFixtures";

const meta: Meta<typeof ExplorerTree> = {
  title: "Workspace/ExplorerTree",
  component: ExplorerTree,
  decorators: [
    (Story) => (
      <div className="bg-app w-60">
        <Story />
      </div>
    ),
  ],
  args: {
    nodes: workspaceFiles,
    selectedId: "release.mdx",
    menu: {
      label: (name) => "Actions for " + name,
      labels: {
        open: "Open",
        copyPath: "Copy path",
        newFile: "New file",
        newFolder: "New folder",
        rename: "Rename",
        delete: "Delete",
      },
      onAction: fn(),
    },
  },
};
export default meta;
type Story = StoryObj<typeof ExplorerTree>;

export const RightClickFile: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const file = canvas.getByRole("button", { name: "Release notes.mdx" });
    await userEvent.pointer({ target: file, keys: "[MouseRight]" });
    const menu = await body.findByRole("menu", { name: "Actions for Release notes.mdx" });
    await expect(within(menu).queryByRole("menuitem", { name: "New folder" })).toBeNull();
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Copy path" }));
    await expect(args.menu!.onAction).toHaveBeenCalledWith("copyPath", workspaceFiles[1]);
    await expect(body.queryByRole("menu")).toBeNull();
  },
};
export const KeyboardFolder: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const actions = canvas.getByRole("button", { name: "Actions for Research" });
    actions.focus();
    await userEvent.keyboard("{ArrowDown}");
    const menu = await body.findByRole("menu", { name: "Actions for Research" });
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: "Copy path" })).toHaveFocus(),
    );
    await expect(within(menu).queryByRole("menuitem", { name: "Open" })).toBeNull();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(args.menu!.onAction).toHaveBeenCalledWith("newFile", workspaceFiles[0]);
    await expect(actions).toHaveFocus();
    await expect(body.queryByRole("menu")).toBeNull();
  },
};
export const Filtered: Story = {
  args: { menu: undefined, nodes: workspaceFiles.slice(1, 2), onNodeSelect: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("treeitem", { name: "Release notes.mdx", selected: true }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Actions for/ })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Release notes.mdx" }));
    await expect(args.onNodeSelect).toHaveBeenCalledWith(workspaceFiles[1]);
  },
};
