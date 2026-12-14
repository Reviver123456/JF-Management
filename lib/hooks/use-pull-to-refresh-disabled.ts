"use client";

import { useEffect } from "react";

export function usePullToRefreshDisabled(disabled: boolean) {
  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    if (disabled) {
      document.documentElement.dataset.ptrDisabled = "true";
    } else {
      delete document.documentElement.dataset.ptrDisabled;
    }

    return () => {
      delete document.documentElement.dataset.ptrDisabled;
    };
  }, [disabled]);
}