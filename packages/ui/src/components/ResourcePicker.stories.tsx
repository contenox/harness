import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { useState } from "react";
import { ResourcePicker, ResourceSearch } from "./ResourcePicker";
import { usePageHistory } from "../hooks/usePageHistory";
import { Button } from "./Button";

const meta = { title: "Components/ResourcePicker" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Choose() {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const pages = usePageHistory("");
  const results = [
    { id: "a", name: "Atlas" },
    { id: "z", name: "Zenith" },
  ].filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));
  const start = pages.position ? results.findIndex((item) => item.id === pages.position) : 0;
  const next = results[start + 1];
  return (
    <>
      <ResourceSearch
        label="Search"
        query={query}
        onQueryChange={(value) => {
          pages.reset();
          setQuery(value);
        }}
      />
      <ResourcePicker
        items={results.slice(start, start + 1)}
        getKey={(item) => item.id}
        getLabel={(item) => item.name}
        onPick={(item) => setPicked(item.id)}
        pagination={
          <div className="flex gap-2">
            <Button type="button" disabled={!pages.hasPrevious} onClick={pages.previous}>
              Previous
            </Button>
            <Button type="button" disabled={!next} onClick={() => pages.next(next.id)}>
              Next
            </Button>
          </div>
        }
      />
      <p>{picked && "Selected " + picked}</p>
    </>
  );
}

export const SearchAndChoose: Story = {
  render: () => <Choose />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = (name: string) => canvas.getByRole("button", { name });
    await expect(button("Previous")).toBeDisabled();
    await userEvent.click(button("Next"));
    await expect(button("Zenith")).toBeVisible();
    await expect(button("Next")).toBeDisabled();
    await userEvent.click(button("Previous"));
    await expect(button("Atlas")).toBeVisible();
    await userEvent.click(button("Next"));
    const search = canvas.getByLabelText("Search");
    await userEvent.type(search, "xxx");
    await expect(canvas.getByRole("status")).toHaveTextContent("No results.");
    await userEvent.clear(search);
    await userEvent.type(search, "at");
    await expect(button("Previous")).toBeDisabled();
    await userEvent.tab();
    await expect(button("Atlas")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Selected a")).toBeVisible();
  },
};
