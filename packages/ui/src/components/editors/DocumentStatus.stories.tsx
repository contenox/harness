import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { DocumentStatus } from "./DocumentStatus";

const meta: Meta<typeof DocumentStatus> = {
  title: "Workspace/DocumentStatus",
  component: DocumentStatus,
  args: {
    countLabel: "128 words",
    labels: { saving: "Saving…", saved: "Saved", unsaved: "Unsaved", save: "Save" },
    state: "saved",
    onSave: fn(),
  },
};
export default meta;
type Story = StoryObj<typeof DocumentStatus>;
const checkSave: Story["play"] = async ({ canvasElement, args }) => {
  const canvas = within(canvasElement);
  await expect(canvas.getByText(args.labels[args.state])).toBeVisible();
  const button = canvas.getByRole("button", { name: "Save" });
  if (args.state === "unsaved" && !args.saveDisabled) {
    await userEvent.click(button);
    await expect(args.onSave).toHaveBeenCalledOnce();
  } else {
    await expect(button).toBeDisabled();
  }
};

export const Saved: Story = { play: checkSave };
export const Unsaved: Story = { args: { state: "unsaved" }, play: checkSave };
export const Saving: Story = { args: { state: "saving" }, play: checkSave };
export const Conflict: Story = { args: { state: "unsaved", saveDisabled: true }, play: checkSave };
export const SourceView: Story = {
  args: { countLabel: "42 lines", toggleView: { label: "Preview", onClick: fn() } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("42 lines")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Preview" }));
    await expect(args.toggleView!.onClick).toHaveBeenCalledOnce();
  },
};
