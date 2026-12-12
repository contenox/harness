import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { DocumentToolbar, type DocumentToolbarProps } from "./DocumentToolbar";
import { viewLabels } from "../workspaceFixtures";

function Controls(props: DocumentToolbarProps) {
  const [view, setView] = useState(props.view);
  const [open, setOpen] = useState(props.outlineOpen);
  return (
    <div className="flex items-center gap-0.5">
      <DocumentToolbar
        {...props}
        view={view}
        outlineOpen={open}
        onViewChange={(next) => {
          setView(next);
          props.onViewChange(next);
        }}
        onToggleOutline={() => {
          setOpen(!open);
          props.onToggleOutline?.();
        }}
      />
    </div>
  );
}

const meta: Meta<typeof DocumentToolbar> = {
  title: "Workspace/DocumentToolbar",
  component: DocumentToolbar,
  render: (args) => <Controls {...args} />,
  args: {
    labels: viewLabels,
    view: "split",
    canSplit: true,
    onViewChange: fn(),
    onToggleOutline: fn(),
    outlineShortcut: "Alt+O",
    previewShortcut: "Alt+P",
  },
};
export default meta;
type Story = StoryObj<typeof DocumentToolbar>;

export const Markdown: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = (name: string) => canvas.getByRole("button", { name });
    await expect(button("Split")).toHaveAttribute("aria-pressed", "true");
    for (const mode of ["Edit", "Preview", "Split"]) {
      await userEvent.click(button(mode));
      await expect(button(mode)).toHaveAttribute("aria-pressed", "true");
      await expect(args.onViewChange).toHaveBeenLastCalledWith(mode.toLowerCase());
      await expect(
        within(canvas.getByRole("group")).getAllByRole("button", { pressed: true }),
      ).toHaveLength(1);
    }
    await userEvent.click(button("Outline"));
    await expect(button("Outline")).toHaveAttribute("aria-pressed", "true");
  },
};

export const Narrow: Story = {
  args: { view: "edit", canSplit: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Split" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Preview" })).toHaveAttribute(
      "title",
      "Preview (Alt+P)",
    );
  },
};

export const StructuredData: Story = {
  args: { view: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("group")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Outline" })).toBeVisible();
  },
};
