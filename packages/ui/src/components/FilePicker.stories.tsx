import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { FilePicker } from "./FilePicker";

const meta = { title: "Components/FilePicker" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Upload() {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <>
      <FilePicker
        label="Choose file"
        inputLabel="Local file"
        accept="text/plain"
        onPick={(file) => setPicked((previous) => [...previous, file.name])}
      />
      <output>{picked.join(", ")}</output>
    </>
  );
}
export const RepeatFile: Story = {
  render: () => <Upload />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Local file");
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await userEvent.upload(input, file);
    await expect(input).toHaveValue("");
    await userEvent.upload(input, file);
    await expect(canvas.getByRole("status")).toHaveTextContent("notes.txt, notes.txt");
  },
};

export const Busy: Story = {
  render: () => <FilePicker label="Choose" busy busyLabel="Uploading" onPick={() => {}} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Uploading" })).toBeDisabled();
    await expect(canvas.getByLabelText("Choose")).toBeDisabled();
  },
};
