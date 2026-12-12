import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DockablePanel } from "./DockablePanel";
import { Button } from "./Button";
import { Input } from "./Input";

const meta = {
  title: "Layout/DockablePanel",
  component: DockablePanel,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DockablePanel>;
export default meta;
type Story = StoryObj<typeof DockablePanel>;

function Example({ initial = false }: { initial?: boolean }) {
  const [floating, setFloating] = useState(initial);
  const [visible, setVisible] = useState(true);
  return (
    <div className="flex h-screen">
      <div className="flex-1 p-3">
        <Button onClick={() => setVisible(true)}>Show chat</Button>
      </div>
      <DockablePanel
        visible={visible}
        placement={floating ? "floating" : "docked"}
        className={floating ? undefined : "w-80 border-l border-line"}
        labels={{ title: "Chat", dock: "Dock", float: "Float", minimize: "Minimize", move: "Move" }}
        onFloatChange={setFloating}
        onMinimize={() => setVisible(false)}
      >
        <div className="mt-auto p-3">
          <Input aria-label="Draft" />
        </div>
      </DockablePanel>
    </div>
  );
}
export const Floating: Story = { render: () => <Example initial /> };
export const DockAndRestore: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = (name: string) => canvas.getByRole("button", { name });
    const draft = canvas.getByRole("textbox");
    await userEvent.type(draft, "Review the wording");
    await userEvent.click(button("Float"));
    await userEvent.click(button("Minimize"));
    await expect(draft).not.toBeVisible();
    await userEvent.click(button("Show chat"));
    await userEvent.click(button("Dock"));
    await expect(canvas.getByRole("textbox")).toBe(draft);
    await expect(draft).toHaveValue("Review the wording");
  },
};
