import { useEffect, useState } from "react";
import { cn } from "../utils";

export type MediaPreviewProps = {
  blob: Blob;
  type: "image" | "audio" | "video";
  label: string;
  errorLabel?: string;
  className?: string;
};

/** Render already-authorized bytes. The preview owns the lifetime of its object URL. */
export function MediaPreview({
  blob,
  type,
  label,
  errorLabel = "Preview unavailable.",
  className,
}: MediaPreviewProps) {
  const [source, setSource] = useState<{ blob: Blob; url: string }>();
  const [failed, setFailed] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setSource({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  if (source?.blob !== blob) return null;
  if (failed === source.url)
    return (
      <p role="alert" className="p-2 text-sm">
        {errorLabel}
      </p>
    );
  const media = { src: source.url, onError: () => setFailed(source.url) };
  if (type === "audio")
    return (
      <audio {...media} controls className={cn("m-2 max-w-full", className)} aria-label={label} />
    );
  if (type === "video")
    return (
      <video
        {...media}
        controls
        className={cn("max-h-full max-w-full", className)}
        aria-label={label}
      />
    );
  return (
    <img {...media} className={cn("max-h-full max-w-full object-contain", className)} alt={label} />
  );
}
