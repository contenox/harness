import type { ReactNode } from "react";
import { GripHorizontal, Minus, PanelRight, PictureInPicture2 } from "lucide-react";
import { cn } from "../utils";
import { IconButton } from "./IconButton";
import { useFloatingPosition } from "./useFloatingPosition";

export interface DockablePanelProps {
  placement: "primary" | "docked" | "floating";
  visible: boolean;
  allowFloat?: boolean;
  labels: { title: string; move: string; dock: string; float: string; minimize: string };
  onFloatChange: (floating: boolean) => void;
  onMinimize: () => void;
  className?: string;
  children: ReactNode;
}

/** One mounted subtree across all placements so input, focus and scroll state survive. */
export function DockablePanel({
  placement,
  visible,
  allowFloat = true,
  labels,
  onFloatChange,
  onMinimize,
  children,
  className,
}: DockablePanelProps) {
  const floating = placement === "floating";
  const { panel, grip, style } = useFloatingPosition(floating && visible);
  const PlaceIcon = floating ? PanelRight : PictureInPicture2;
  return (
    <div
      ref={panel}
      role="region"
      aria-label={labels.title}
      data-placement={placement}
      hidden={!visible}
      style={floating ? style : undefined}
      className={cn(
        "flex min-h-0 min-w-0 flex-col [&[hidden]]:hidden",
        floating &&
          "fixed bottom-3 left-[max(8px,calc(50vw-21rem))] z-40 h-[min(34rem,calc(100dvh-64px))] w-[min(42rem,calc(100vw-16px))] overflow-hidden rounded-xl border border-line-strong bg-app shadow-xl",
        className,
      )}
    >
      {placement !== "primary" && (
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-raised px-2">
          {floating && (
            <IconButton
              size="sm"
              label={labels.move}
              className="cursor-grab touch-none active:cursor-grabbing"
              {...grip}
            >
              <GripHorizontal className="size-4" aria-hidden />
            </IconButton>
          )}
          <span className="mr-auto truncate px-1 text-[13px] font-medium">{labels.title}</span>
          {allowFloat && (
            <IconButton
              size="sm"
              label={floating ? labels.dock : labels.float}
              onClick={() => onFloatChange(!floating)}
            >
              <PlaceIcon className="size-4" aria-hidden />
            </IconButton>
          )}
          <IconButton size="sm" label={labels.minimize} onClick={onMinimize}>
            <Minus className="size-4" aria-hidden />
          </IconButton>
        </div>
      )}
      {children}
    </div>
  );
}
