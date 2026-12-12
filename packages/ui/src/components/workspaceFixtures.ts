import type { FileTreeNode } from "./FileTree";

export const workspaceFiles: FileTreeNode[] = [
  {
    id: "research",
    name: "Research",
    isDirectory: true,
    children: [
      {
        id: "research/interviews.md",
        name: "Interview notes.md",
        path: "Research/Interview notes.md",
      },
      { id: "research/results.csv", name: "Results.csv" },
    ],
  },
  { id: "release.mdx", name: "Release notes.mdx" },
  { id: "schedule.yaml", name: "Schedule.yaml" },
  { id: "publish.ts", name: "Publish.ts" },
];
export const projectLabels = {
  root: "Files in Contenox Scratchpad",
  more: "More workspace actions",
  newFile: "New file",
  newFolder: "New folder",
  refresh: "Refresh",
};
export const viewLabels = {
  view: "Document view",
  outline: "Outline",
  edit: "Edit",
  split: "Split",
  preview: "Preview",
};
