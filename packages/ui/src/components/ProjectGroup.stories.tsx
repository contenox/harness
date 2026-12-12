import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Plus } from "lucide-react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { IconButton } from "./IconButton";
import { ProjectGroup, type ProjectGroupProps } from "./ProjectGroup";
import { SidebarItem } from "./SidebarItem";
import { SidebarSection } from "./SidebarSection";

function Projects(args: ProjectGroupProps) {
  const [open, setOpen] = useState(args.open);
  return (
    <SidebarSection title="Projects" className="bg-sidebar w-64 p-2">
      <ProjectGroup
        {...args}
        open={open}
        onToggle={() => {
          setOpen(!open);
          args.onToggle();
        }}
        actions={
          <IconButton label={"New session in " + args.title} size="xs">
            <Plus size={14} />
          </IconButton>
        }
      />
    </SidebarSection>
  );
}

const meta: Meta<typeof ProjectGroup> = {
  title: "Workspace/ProjectGroup",
  component: ProjectGroup,
  render: (args) => <Projects {...args} />,
  args: {
    title: "Contenox Scratchpad",
    open: true,
    onToggle: fn(),
    children: (
      <>
        <SidebarItem level={1} active>
          Launch notes
        </SidebarItem>
        <SidebarItem level={1}>Editorial planning</SidebarItem>
      </>
    ),
  },
};
export default meta;
type Story = StoryObj<typeof ProjectGroup>;

export const Sessions: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("button", { name: args.title });
    await expect(canvas.getByRole("button", { name: "Launch notes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await userEvent.click(group);
    await expect(group).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByText("Launch notes")).toBeNull();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Launch notes")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "New session in " + args.title }));
    await expect(args.onToggle).toHaveBeenCalledTimes(2);
  },
};

export const LongName: Story = {
  globals: { theme: "light" },
  args: { title: "Documentation and release planning for the next quarter", open: false },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("button", { name: args.title });
    await expect(group).toHaveAttribute("title", args.title);
    group.focus();
    await userEvent.tab();
    const action = canvas.getByRole("button", { name: "New session in " + args.title });
    await expect(action).toHaveFocus();
    await waitFor(() => expect(action).toBeVisible());
  },
};
