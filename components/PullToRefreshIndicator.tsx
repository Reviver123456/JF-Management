"use client";

import type { CSSProperties } from "react";
import { Loader2 } from "lucide-react";
import { useUi } from "@/lib/i18n";

export function PullToRefreshIndicator({
  isRefreshing,
  pullDistance,
  pullProgress,
  visible
}: {
  isRefreshing: boolean;
  pullDistance: number;
  pullProgress: number;
  visible: boolean;
}) {
  const { t } = useUi();

  if (!visible) {
    return null;
  }

  const ready = pullProgress >= 1 || isRefreshing;
  const label = isRefreshing
    ? t("pullToRefresh.refreshing")
    : ready
      ? t("pullToRefresh.release")
      : t("pullToRefresh.pull");

  return (
    <div
      aria-hidden={!visible}
      aria-live="polite"
      className="pullToRefreshIndicator"
      style={{ "--pull-offset": `${pullDistance}px` } as CSSProperties}
    >
      <div className={ready ? "pullToRefreshBubble ready" : "pullToRefreshBubble"}>
        <Loader2 className={isRefreshing ? "pullToRefreshSpinner spinning" : "pullToRefreshSpinner"} size={16} />
        <span>{label}</span>
      </div>
    </div>
  );
}