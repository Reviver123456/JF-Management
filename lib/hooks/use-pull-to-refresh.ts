"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PULL_ACTIVATE_PX = 10;
const PULL_REFRESH_PX = 72;
const PULL_MAX_PX = 112;
const MOBILE_MAX_WIDTH = 900;

type PullToRefreshState = {
  isMobile: boolean;
  isRefreshing: boolean;
  pullDistance: number;
};

function isPullToRefreshDisabled() {
  if (typeof document === "undefined") {
    return true;
  }

  return document.documentElement.dataset.ptrDisabled === "true";
}

function getScrollTop() {
  if (typeof window === "undefined") {
    return 0;
  }

  return window.scrollY || document.documentElement.scrollTop || 0;
}

export function usePullToRefresh({
  enabled,
  onRefresh
}: {
  enabled: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [state, setState] = useState<PullToRefreshState>({
    isMobile: false,
    isRefreshing: false,
    pullDistance: 0
  });
  const touchStartYRef = useRef(0);
  const trackingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);

  const setPullDistance = useCallback((value: number) => {
    pullDistanceRef.current = value;
    setState((current) => ({ ...current, pullDistance: value }));
  }, []);

  const setRefreshing = useCallback((value: boolean) => {
    refreshingRef.current = value;
    setState((current) => ({ ...current, isRefreshing: value }));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const media = window.matchMedia(`(max-width: ${MOBILE_MAX_WIDTH}px)`);
    const syncMobile = () => {
      setState((current) => ({ ...current, isMobile: media.matches }));
    };

    syncMobile();
    media.addEventListener("change", syncMobile);

    return () => media.removeEventListener("change", syncMobile);
  }, []);

  useEffect(() => {
    if (!enabled || !state.isMobile || typeof window === "undefined") {
      return undefined;
    }

    const onTouchStart = (event: TouchEvent) => {
      if (refreshingRef.current || isPullToRefreshDisabled() || getScrollTop() > 0 || event.touches.length !== 1) {
        trackingRef.current = false;
        return;
      }

      touchStartYRef.current = event.touches[0].clientY;
      trackingRef.current = true;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!trackingRef.current || refreshingRef.current || isPullToRefreshDisabled()) {
        return;
      }

      if (getScrollTop() > 0) {
        trackingRef.current = false;
        setPullDistance(0);
        return;
      }

      const deltaY = event.touches[0].clientY - touchStartYRef.current;

      if (deltaY <= PULL_ACTIVATE_PX) {
        setPullDistance(0);
        return;
      }

      event.preventDefault();
      setPullDistance(Math.min(PULL_MAX_PX, deltaY * 0.5));
    };

    const onTouchEnd = async () => {
      if (!trackingRef.current || refreshingRef.current) {
        trackingRef.current = false;
        setPullDistance(0);
        return;
      }

      trackingRef.current = false;
      const shouldRefresh = pullDistanceRef.current >= PULL_REFRESH_PX;
      setPullDistance(shouldRefresh ? PULL_REFRESH_PX : 0);

      if (!shouldRefresh) {
        return;
      }

      setRefreshing(true);

      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPullDistance(0);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [enabled, onRefresh, setPullDistance, setRefreshing, state.isMobile]);

  return {
    isRefreshing: state.isRefreshing,
    pullDistance: state.pullDistance,
    pullProgress: Math.min(1, state.pullDistance / PULL_REFRESH_PX),
    visible: state.isMobile && (state.pullDistance > 0 || state.isRefreshing)
  };
}