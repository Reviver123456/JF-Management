"use client";

import { useEffect } from "react";
import { registerAppRefreshHandler } from "@/lib/app-refresh";

type Options = {
  enabled?: boolean;
  runOnMount?: boolean;
};

export function useRegisterAppRefresh(
  handler: () => void | Promise<void>,
  options: Options | boolean = true
) {
  const enabled = typeof options === "boolean" ? options : (options.enabled ?? true);
  const runOnMount = typeof options === "boolean" ? false : (options.runOnMount ?? false);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const unregister = registerAppRefreshHandler(handler);

    if (runOnMount) {
      void Promise.resolve().then(() => handler());
    }

    return unregister;
  }, [enabled, handler, runOnMount]);
}