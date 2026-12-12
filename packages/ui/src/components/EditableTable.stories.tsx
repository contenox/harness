import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { EditableTable, type EditableTableValue } from "./EditableTable";

const meta = { title: "Components/EditableTable" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Grid() {
  const [value, setValue] = useState<EditableTableValue>({ cells: [["Name"], ["A"]], align: [""] });
  return <EditableTable value={value} onChange={setValue} />;
}
export const EditGrid: Story = {
  render: () => <Grid />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const click = (name: string) => userEvent.click(canvas.getByRole("button", { name }));
    await click("Add column");
    await click("Add row");
    await userEvent.selectOptions(canvas.getByLabelText("Column 2 alignment"), "right");
    await userEvent.type(canvas.getByLabelText("Column 2 heading"), "Count");
    await userEvent.type(canvas.getByLabelText("Row 2 column 2"), "42");
    await click("Remove column 1");
    await click("Remove row 1");
    await expect(canvas.getByLabelText("Column 1 heading")).toHaveValue("Count");
    await expect(canvas.getByLabelText("Column 1 alignment")).toHaveValue("right");
    await expect(canvas.getByLabelText("Row 1 column 1")).toHaveValue("42");
    await expect(canvas.queryByRole("button", { name: "Remove column 1" })).toBeNull();
  },
};
