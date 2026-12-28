"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";

export function OfflineRetryButton() {
  const [retrying, setRetrying] = React.useState(false);

  const handleRetry = () => {
    setRetrying(true);
    window.location.reload();
  };

  return (
    <button
      type="button"
      onClick={handleRetry}
      disabled={retrying}
      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md text-xs font-semibold bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white shadow-xs transition-all disabled:opacity-60"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
      <span>{retrying ? "Reconnecting..." : "Retry Connection"}</span>
    </button>
  );
}
