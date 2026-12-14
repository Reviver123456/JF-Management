import Image from "next/image";
import { JF_LOGO_ALT, JF_LOGO_SRC } from "@/lib/branding";

export function BrandLogo({
  className,
  height,
  native = false,
  priority = false,
  width
}: {
  className?: string;
  height: number;
  native?: boolean;
  priority?: boolean;
  width: number;
}) {
  if (native) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static public asset in portals/overlays
      <img
        alt={JF_LOGO_ALT}
        className={className}
        decoding="async"
        height={height}
        loading={priority ? "eager" : "lazy"}
        src={JF_LOGO_SRC}
        width={width}
      />
    );
  }

  return (
    <Image
      alt={JF_LOGO_ALT}
      className={className}
      height={height}
      priority={priority}
      src={JF_LOGO_SRC}
      unoptimized
      width={width}
    />
  );
}