import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { JsonField } from "./JsonField";

const meta = { title: "Forms/JsonField" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Draft() {
  const [value, setValue] = useState<unknown>(1);
  return (
    <form>
      <JsonField aria-label="Payload" defaultValue="1" onParsed={setValue} />
      <output>{JSON.stringify(value) ?? "Empty"}</output>
    </form>
  );
}

export const InvalidDraft: Story = {
  render: () => <Draft />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Payload");
    await userEvent.type(input, "x");
    await expect(input).toHaveValue("1x");
    await expect(input).toBeInvalid();
    await expect(canvas.getByRole("alert")).toHaveTextContent("Enter valid JSON.");
    await expect(canvas.getByRole("status")).toHaveTextContent("1");
    await userEvent.clear(input);
    await expect(input).toBeValid();
    await expect(canvas.getByRole("status")).toHaveTextContent("Empty");
    await userEvent.type(input, "false");
    await expect(canvas.getByRole("status")).toHaveTextContent("false");
  },
};

export const Controlled: Story = {
  render: () => <JsonField aria-label="Preview" value="bad" invalidLabel="Invalid payload" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("alert")).toHaveTextContent("Invalid payload");
    await expect(canvas.getByLabelText("Preview")).toBeInvalid();
  },
};
