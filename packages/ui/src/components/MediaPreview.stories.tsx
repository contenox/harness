import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { waitFor } from "storybook/test";
import { MediaPreview } from "./MediaPreview";
import { Button } from "./Button";

const meta = { title: "Components/MediaPreview" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const picture = new Blob(
  [
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><circle cx="80" cy="45" r="36" fill="teal"/></svg>',
  ],
  { type: "image/svg+xml" },
);
const broken = new Blob(["not an image"], { type: "image/png" });
function Preview() {
  const [blob, setBlob] = useState<Blob | null>(picture);
  return (
    <>
      {blob && <MediaPreview type="image" blob={blob} label="Circle" errorLabel="Cannot preview" />}
      <Button type="button" onClick={() => setBlob(broken)}>
        Replace
      </Button>
      <Button type="button" onClick={() => setBlob(picture)}>
        Restore
      </Button>
      <Button type="button" onClick={() => setBlob(null)}>
        Close
      </Button>
    </>
  );
}

export const ObjectLifetime: Story = {
  render: () => <Preview />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const current = async () => {
      const img = (await canvas.findByRole("img", { name: "Circle" })) as HTMLImageElement;
      await waitFor(() => expect(img.naturalWidth).toBe(160));
      return img.src;
    };
    const click = (name: string) => userEvent.click(canvas.getByRole("button", { name }));
    const first = await current();
    await click("Replace");
    await expect(await canvas.findByRole("alert")).toHaveTextContent("Cannot preview");
    await expect(fetch(first)).rejects.toThrow();
    await click("Restore");
    const second = await current();
    await expect(second).not.toBe(first);
    await click("Close");
    await expect(fetch(second)).rejects.toThrow();
  },
};
