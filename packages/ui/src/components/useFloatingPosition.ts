import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

type Point = { x: number; y: number };

export function useFloatingPosition(visible: boolean) {
  const panel = useRef<HTMLDivElement>(null);
  const offset = useRef<Point | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const move = useCallback((x: number, y: number) => {
    const box = panel.current?.getBoundingClientRect();
    if (!box?.width || !box.height) return;
    setPosition({
      x: Math.max(8, Math.min(x, window.innerWidth - box.width - 8)),
      y: Math.max(48, Math.min(y, window.innerHeight - box.height - 8)),
    });
  }, []);
  const placed = position !== null;
  useLayoutEffect(() => {
    if (!visible || !placed) return;
    const clamp = () => {
      const box = panel.current?.getBoundingClientRect();
      if (box) move(box.left, box.top);
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [move, placed, visible]);
  const grip = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      const box = panel.current?.getBoundingClientRect();
      if (!box || e.button !== 0) return;
      offset.current = { x: e.clientX - box.left, y: e.clientY - box.top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      if (offset.current) move(e.clientX - offset.current.x, e.clientY - offset.current.y);
    },
    onLostPointerCapture() {
      offset.current = null;
    },
    onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
      const box = panel.current?.getBoundingClientRect();
      const arrows: Record<string, Point> = {
        ArrowLeft: { x: -24, y: 0 },
        ArrowRight: { x: 24, y: 0 },
        ArrowUp: { x: 0, y: -24 },
        ArrowDown: { x: 0, y: 24 },
      };
      const direction = arrows[e.key];
      if (box && direction) {
        e.preventDefault();
        move(box.left + direction.x, box.top + direction.y);
      }
    },
  };
  const style: CSSProperties | undefined = position
    ? { left: position.x, top: position.y, bottom: "auto", right: "auto" }
    : undefined;
  return { panel, style, grip };
}
