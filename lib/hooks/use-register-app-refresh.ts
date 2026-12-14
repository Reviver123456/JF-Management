"use client";

import { useEffect } from "react";
import { registerAppRefreshHandler } from "@/lib/app-refresh";

export function useRegisterAppRefresh(handler: () => void | Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    return registerAppRefreshHandler(handler);
  }, [enabled, handler]);
}