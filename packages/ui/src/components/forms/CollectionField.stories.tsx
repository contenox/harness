import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { CollectionField } from "./CollectionField";
import { Input } from "../Input";

const meta = { title: "Forms/CollectionField" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function List() {
  const [items, setItems] = useState(["One", "Two"]);
  return (
    <CollectionField
      label="Choices"
      items={items}
      onChange={setItems}
      createItem={() => ""}
      renderItem={(item, update, i) => (
        <Input
          aria-label={"Choice " + (i + 1)}
          value={item}
          onChange={(event) => update(event.target.value)}
        />
      )}
    />
  );
}
export const Reorder: Story = {
  render: () => <List />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const first = canvas.getByLabelText("Choice 1");
    const buttons = (name: string) => canvas.getAllByRole("button", { name });
    await expect(buttons("Move up")[0]).toBeDisabled();
    await userEvent.type(first, "!");
    await userEvent.click(buttons("Move down")[0]);
    await expect(canvas.getByLabelText("Choice 2")).toBe(first);
    await expect(first).toHaveValue("One!");
    await userEvent.click(buttons("Remove item")[0]);
    await expect(canvas.getByLabelText("Choice 1")).toBe(first);
    await userEvent.click(buttons("Add item")[0]);
    await expect(canvas.getByLabelText("Choice 2")).toHaveValue("");
  },
};
