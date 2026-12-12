import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { ResourceState } from "./ResourceState";

const meta = { title: "Components/ResourceState" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Retry() {
  const [failed, setFailed] = useState(true);
  return (
    <ResourceState error={failed ? "Unable to load" : undefined} onRetry={() => setFailed(false)}>
      Loaded
    </ResourceState>
  );
}
export const Recover: Story = {
  render: () => <Retry />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert")).toHaveTextContent("Unable to load");
    await expect(canvas.queryByText("Loaded")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(canvas.getByText("Loaded")).toBeVisible();
  },
};

export const Loading: Story = {
  render: () => (
    <ResourceState loading empty>
      Hidden
    </ResourceState>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Loading");
    await expect(canvas.queryByText("Hidden")).toBeNull();
  },
};
