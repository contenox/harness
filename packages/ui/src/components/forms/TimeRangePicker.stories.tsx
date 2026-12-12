import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { TimeRangePicker } from "./TimeRangePicker";

const meta = { title: "Forms/TimeRangePicker" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function ReportWindow() {
  const [choice, setChoice] = useState("day");
  const [applied, setApplied] = useState("day");
  return (
    <>
      <TimeRangePicker
        label="Window"
        options={[
          { value: "day", label: "Today" },
          { value: "dates", label: "Custom" },
        ]}
        value={choice}
        onChange={(value) => {
          setChoice(value);
          if (value !== "dates") setApplied(value);
        }}
        custom={{
          value: "dates",
          min: "2026-03-01",
          max: "2026-03-10",
          initial: { start: "2026-03-08", end: "2026-03-07" },
          onApply: ({ start, end }) => setApplied(start + " / " + end),
        }}
      />
      <output>{applied}</output>
    </>
  );
}

export const CustomDates: Story = {
  render: () => <ReportWindow />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByLabelText("Window");
    await userEvent.selectOptions(select, "dates");
    const end = canvas.getByLabelText("End date");
    await expect(end).toBeInvalid();
    const apply = canvas.getByRole("button", { name: "Apply" });
    await userEvent.click(apply);
    await expect(canvas.getByRole("status")).toHaveTextContent("day");
    await userEvent.clear(end);
    await userEvent.type(end, "2026-03-09");
    await expect(end).toBeValid();
    await expect(canvas.getByRole("status")).toHaveTextContent("day");
    await userEvent.click(apply);
    await expect(canvas.getByRole("status")).toHaveTextContent("2026-03-08 / 2026-03-09");
    await userEvent.selectOptions(select, "day");
    await expect(canvas.queryByLabelText("Start date")).toBeNull();
    await expect(canvas.getByRole("status")).toHaveTextContent("day");
  },
};
