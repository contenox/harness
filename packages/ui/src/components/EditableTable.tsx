import { Input } from "./Input";
import { Button } from "./Button";
import { Select } from "./Select";

export type TableAlignment = "" | "left" | "center" | "right";
/** A rectangular matrix. Row zero contains the headings, with one alignment per column. */
export type EditableTableValue = { cells: string[][]; align: TableAlignment[] };
const defaults = {
  alignment: (column: number) => "Column " + column + " alignment",
  heading: (column: number) => "Column " + column + " heading",
  cell: (row: number, column: number) => "Row " + row + " column " + column,
  removeColumn: (column: number) => "Remove column " + column,
  removeRow: (row: number) => "Remove row " + row,
  addColumn: "Add column",
  addRow: "Add row",
  default: "Default alignment",
  left: "Left",
  center: "Center",
  right: "Right",
};
export type EditableTableProps = {
  value: EditableTableValue;
  onChange: (value: EditableTableValue) => void;
  labels?: Partial<typeof defaults>;
};

export function EditableTable({ value: data, onChange, labels }: EditableTableProps) {
  const ui = { ...defaults, ...labels };
  const { cells, align } = data;
  function changeCell(row: number, col: number, value: string) {
    onChange({
      ...data,
      cells: cells.map((r, i) => (i === row ? r.map((v, j) => (j === col ? value : v)) : r)),
    });
  }
  return (
    <div className="grid min-w-0 gap-2">
      <div className="overflow-auto">
        <table className="w-full [&_td]:min-w-28 [&_td]:p-1 [&_th]:min-w-28 [&_th]:p-1">
          <thead>
            <tr>
              {align.map((value, i) => (
                <th key={i}>
                  <Select
                    aria-label={ui.alignment(i + 1)}
                    value={value}
                    onChange={(e) =>
                      onChange({
                        ...data,
                        align: align.map((v, j) =>
                          i === j ? (e.target.value as TableAlignment) : v,
                        ),
                      })
                    }
                    options={(["", "left", "center", "right"] as const).map((value) => ({
                      value,
                      label: ui[value || "default"],
                    }))}
                  />
                  {align.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        onChange({
                          align: align.filter((_, j) => i !== j),
                          cells: cells.map((row) => row.filter((_, j) => i !== j)),
                        })
                      }
                    >
                      {ui.removeColumn(i + 1)}
                    </Button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, i) => (
              <tr key={i}>
                {row.map((value, j) => (
                  <td key={j}>
                    <Input
                      aria-label={i === 0 ? ui.heading(j + 1) : ui.cell(i, j + 1)}
                      value={value}
                      onChange={(e) => changeCell(i, j, e.target.value)}
                    />
                  </td>
                ))}
                {i > 0 && (
                  <td>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onChange({ ...data, cells: cells.filter((_, j) => j !== i) })}
                    >
                      {ui.removeRow(i)}
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChange({ ...data, cells: [...cells, align.map(() => "")] })}
        >
          {ui.addRow}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            onChange({ align: [...align, ""], cells: cells.map((row) => [...row, ""]) })
          }
        >
          {ui.addColumn}
        </Button>
      </div>
    </div>
  );
}
