"use client";

import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useUi } from "@/lib/i18n";

type LoadingButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
};

export function LoadingButton({
  children,
  className = "button primary",
  disabled,
  icon,
  loading = false,
  loadingLabel,
  type = "button",
  ...rest
}: LoadingButtonProps) {
  const { t } = useUi();
  const busy = Boolean(loading);
  const classNames = [className, busy ? "isLoading" : ""].filter(Boolean).join(" ");

  return (
    <button
      {...rest}
      aria-busy={busy || undefined}
      className={classNames}
      disabled={disabled || busy}
      type={type}
    >
      {busy ? <Loader2 aria-hidden className="buttonSpinner" size={16} /> : icon}
      {busy ? loadingLabel ?? t("common.saving") : children}
    </button>
  );
}