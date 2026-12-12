import type { ReactNode } from "react";
import { InlineNotice } from "./InlineNotice";
import { Button } from "./Button";

export type ResourceStateProps = {
  loading?: boolean;
  loadingLabel?: ReactNode;
  error?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  empty?: boolean;
  emptyLabel?: ReactNode;
  children: ReactNode;
};

export function ResourceState({
  loading,
  loadingLabel = "Loading…",
  error,
  onRetry,
  retryLabel = "Try again",
  empty,
  emptyLabel = "No results.",
  children,
}: ResourceStateProps) {
  if (error != null)
    return (
      <div className="grid justify-items-start gap-2">
        <InlineNotice role="alert" variant="error">
          {error}
        </InlineNotice>
        {onRetry && (
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    );
  if (loading || empty)
    return (
      <p role="status" className="text-sm text-text-muted">
        {loading ? loadingLabel : emptyLabel}
      </p>
    );
  return <>{children}</>;
}
