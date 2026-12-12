import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { Input } from "../Input";

export type DecimalInputProps = Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "type" | "inputMode" | "pattern" | "value" | "defaultValue"
> & {
  /** Maximum number of fractional digits. Zero allows whole numbers only. */
  precision: number;
  value?: string;
  defaultValue?: string;
};

/** Keep the exact digits while editing. Conversion and amount limits belong to the caller. */
export const DecimalInput = forwardRef<HTMLInputElement, DecimalInputProps>(
  ({ precision, ...props }, ref) => {
    if (!Number.isSafeInteger(precision) || precision < 0)
      throw new RangeError("Invalid decimal precision");
    return (
      <Input
        {...props}
        ref={ref}
        type="text"
        inputMode={precision ? "decimal" : "numeric"}
        pattern={precision ? "[0-9]+([.][0-9]{1," + precision + "})?" : "[0-9]+"}
      />
    );
  },
);
DecimalInput.displayName = "DecimalInput";
