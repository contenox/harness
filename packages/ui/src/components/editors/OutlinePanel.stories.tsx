import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { OutlinePanel } from "./OutlinePanel";

const meta: Meta<typeof OutlinePanel> = {
  title: "Workspace/OutlinePanel",
  component: OutlinePanel,
  decorators: [
    (Story) => (
      <div className="relative flex h-96">
        <Story />
      </div>
    ),
  ],
  args: {
    labels: {
      title: "Outline",
      filter: "Filter outline",
      close: "Close",
      expand: "Expand",
      collapse: "Collapse",
      empty: "No headings",
    },
    entries: [
      { title: "Release notes", line: 4, depth: 1 },
      { title: "Migration", line: 7, depth: 2 },
      { title: "Existing installations", line: 9, depth: 4 },
      { title: "Availability", line: 16, depth: 2 },
    ],
    position: { line: 11 },
    onSelect: fn(),
    onClose: fn(),
  },
};
export default meta;
type Story = StoryObj<typeof OutlinePanel>;

export const FilterAndFold: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = (name: string) => canvas.getByRole("button", { name });
    const search = canvas.getByRole("searchbox");
    await expect(button("Existing installations")).toHaveAttribute("aria-current", "location");
    search.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowLeft}");
    await expect(button("Migration")).toHaveFocus();
    await expect(button("Migration")).toHaveAttribute("aria-current", "location");
    await expect(canvas.queryByText("Existing installations")).toBeNull();
    await userEvent.type(search, "install");
    await expect(button("Existing installations")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSelect).toHaveBeenCalledWith(args.entries[2]);
    await userEvent.clear(search);
    await expect(canvas.queryByText("Existing installations")).toBeNull();
    await userEvent.click(button("Expand Migration"));
    await expect(button("Existing installations")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

export const SameLineKeys: Story = {
  args: {
    compact: true,
    position: { line: 1, column: 10 },
    entries: [
      { title: "project", line: 1, column: 2, depth: 1 },
      { title: "name", line: 1, column: 9, depth: 2 },
      { title: "version", line: 1, column: 24, depth: 2 },
    ],
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "name" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    await userEvent.click(canvas.getByRole("button", { name: "version" }));
    await expect(args.onSelect).toHaveBeenCalledWith(args.entries[2]);
  },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No headings")).toBeVisible();
  },
};
