import { forwardRef, useCallback, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../utils";

type Orientation = "horizontal" | "vertical";

interface ResizablePanelGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: Orientation;
}

export const ResizablePanelGroup = forwardRef<HTMLDivElement, ResizablePanelGroupProps>(
  function ResizablePanelGroup({ className, orientation = "horizontal", ...props }, ref) {
    return (
      <div
        ref={ref}
        data-orientation={orientation}
        className={cn(
          "flex min-h-0 min-w-0",
          orientation === "horizontal" ? "flex-row" : "flex-col",
          className,
        )}
        {...props}
      />
    );
  },
);

interface ResizablePanelProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultSize?: string;

  minSize?: number;

  maxSize?: number;
}

export const ResizablePanel = forwardRef<HTMLDivElement, ResizablePanelProps>(
  function ResizablePanel({ className, defaultSize, minSize, maxSize, style, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn("min-h-0 min-w-0 overflow-hidden", className)}
        style={{
          flexBasis: defaultSize,
          flexGrow: defaultSize ? 0 : 1,
          flexShrink: defaultSize ? 0 : 1,
          minWidth: minSize,
          maxWidth: maxSize,
          ...style,
        }}
        {...props}
      />
    );
  },
);

interface ResizablePanelHandleProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: Orientation;
  onResize?: (delta: number) => void;

  onResizeEnd?: () => void;
  /** Side of the divider whose size should stay fixed. */
  target?: "previous" | "next";
  /** Key for the last explicit size in pixels. Automatic clamps never overwrite it. */
  storageKey?: string;
  minimum?: number;
  maximum?: number;
  reserve?: number;
}

export const ResizablePanelHandle = forwardRef<HTMLDivElement, ResizablePanelHandleProps>(
  function ResizablePanelHandle(
    {
      className,
      orientation = "horizontal",
      target = "next",
      minimum = 0,
      maximum = Infinity,
      reserve = 0,
      storageKey,
      onResize,
      onResizeEnd,
      onKeyDown,
      onDoubleClick,
      ...props
    },
    ref,
  ) {
    const innerRef = useRef<HTMLDivElement | null>(null);
    const [dragging, setDragging] = useState(false);
    const resizing = useRef<{ start: number; size: number; initial: string } | null>(null);
    const isHorizontal = orientation === "horizontal";
    const direction = target === "previous" ? 1 : -1;
    const assignRef = useCallback(
      (el: HTMLDivElement | null) => {
        innerRef.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      },
      [ref],
    );

    const adjacent = useCallback(() => {
      const handle = innerRef.current;
      const element =
        target === "previous" ? handle?.previousElementSibling : handle?.nextElementSibling;
      return element instanceof HTMLElement ? element : null;
    }, [target]);
    const measure = useCallback(
      (node: HTMLElement) => (isHorizontal ? node.offsetWidth : node.offsetHeight),
      [isHorizontal],
    );
    const limit = useCallback(
      (node: HTMLElement) =>
        Math.max(minimum, Math.min(maximum, measure(node.parentElement!) - reserve - 1)),
      [minimum, maximum, measure, reserve],
    );
    const reset = useRef<() => void>(() => {});
    useLayoutEffect(() => {
      const node = adjacent();
      const handle = innerRef.current;
      if (!node || !handle) return;
      const { flexBasis, flexGrow, flexShrink } = node.style;
      function restore() {
        Object.assign(node!.style, { flexBasis, flexGrow, flexShrink });
      }
      reset.current = () => {
        restore();
        try {
          if (storageKey) localStorage.removeItem(storageKey);
        } catch {
          /* session only */
        }
        onResizeEnd?.();
      };
      if (storageKey) {
        try {
          const saved = Number(localStorage.getItem(storageKey));
          if (Number.isFinite(saved) && saved > 0)
            setSize(node, Math.min(maximum, Math.max(minimum, saved)));
        } catch {
          /* Storage is optional. */
        }
      }
      function update() {
        if (!node || !handle || !node.parentElement) return;
        const max = limit(node);
        const size = measure(node);
        handle.setAttribute("aria-valuemin", String(minimum));
        handle.setAttribute("aria-valuemax", String(max));
        handle.setAttribute("aria-valuenow", String(Math.max(minimum, Math.min(size, max))));
        handle.setAttribute("aria-valuetext", size + " px");
      }
      update();
      const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
      observer?.observe(node);
      if (node.parentElement) observer?.observe(node.parentElement);
      return () => {
        observer?.disconnect();
        if (storageKey) restore();
      };
    }, [adjacent, storageKey, maximum, minimum, limit, measure, onResizeEnd]);

    function setSize(node: HTMLElement, value: number) {
      Object.assign(node.style, { flexBasis: value + "px", flexGrow: "0", flexShrink: "0" });
    }
    function commit(node: HTMLElement) {
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, String(measure(node)));
        } catch {
          /* session only */
        }
      }
      onResizeEnd?.();
    }
    function finish(cancelled: boolean) {
      const drag = resizing.current;
      if (!drag) return;
      resizing.current = null;
      setDragging(false);
      const node = adjacent();
      if (!node) return;
      if (cancelled) node.style.flex = drag.initial;
      else commit(node);
    }

    return (
      <div
        ref={assignRef}
        role="separator"
        aria-orientation={isHorizontal ? "vertical" : "horizontal"}
        tabIndex={0}
        className={cn(
          "group relative shrink-0 touch-none bg-line transition-colors hover:bg-line-strong focus-visible:outline focus-visible:outline-1 focus-visible:outline-current",
          dragging && "bg-accent/60",
          isHorizontal ? "w-px cursor-col-resize" : "h-px cursor-row-resize",
          isHorizontal
            ? "before:absolute before:inset-y-0 before:-inset-x-1.5 before:content-['']"
            : "before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']",
          className,
        )}
        onPointerDown={(e) => {
          const node = adjacent();
          if (!node || e.button !== 0 || resizing.current) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          resizing.current = {
            start: isHorizontal ? e.clientX : e.clientY,
            size: measure(node),
            initial: node.style.flex,
          };
          setDragging(true);
        }}
        onPointerMove={(e) => {
          const drag = resizing.current;
          const node = adjacent();
          if (!node || !drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const delta = (isHorizontal ? e.clientX : e.clientY) - drag.start;
          const size = Math.min(limit(node), Math.max(minimum, drag.size + direction * delta));
          const previous = measure(node);
          setSize(node, size);
          onResize?.(direction * (size - previous));
        }}
        onPointerCancel={() => finish(true)}
        onLostPointerCapture={() => finish(false)}
        onPointerUp={() => finish(false)}
        onDoubleClick={(e) => {
          onDoubleClick?.(e);
          if (!e.defaultPrevented) reset.current();
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
          const node = adjacent();
          if (!node) return;
          const step = e.shiftKey ? 8 : 32;
          const size = measure(node);
          let next;
          switch (e.key) {
            case isHorizontal ? "ArrowLeft" : "ArrowUp":
              next = size - direction * step;
              break;
            case isHorizontal ? "ArrowRight" : "ArrowDown":
              next = size + direction * step;
              break;
            case "Home":
              next = minimum;
              break;
            case "End":
              next = limit(node);
              break;
            case "Enter":
              e.preventDefault();
              reset.current();
              return;
            default:
              return;
          }
          e.preventDefault();
          next = Math.min(limit(node), Math.max(minimum, next));
          setSize(node, next);
          onResize?.(direction * (next - size));
          commit(node);
        }}
        {...props}
      />
    );
  },
);
