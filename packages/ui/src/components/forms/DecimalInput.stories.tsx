import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DecimalInput } from "./DecimalInput";

const meta = { title: "Forms/DecimalInput" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Precision: Story = {
  render: () => (
    <form>
      <DecimalInput aria-label="Amount" required precision={2} />
      <DecimalInput aria-label="Whole units" precision={0} />
    </form>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText("Amount");
    await userEvent.type(input, "12345678901234567.50");
    await expect(input).toHaveValue("12345678901234567.50");
    await expect(input).toBeValid();
    await userEvent.type(input, "1");
    await expect(input).toBeInvalid();
    const whole = canvas.getByLabelText("Whole units");
    await userEvent.type(whole, "12");
    await expect(whole).toBeValid();
    await userEvent.type(whole, ".1");
    await expect(whole).toBeInvalid();
  },
};
