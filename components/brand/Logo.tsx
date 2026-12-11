import Image from "next/image";
import { cn } from "@/lib/utils";

/** Natural size of the cropped logo files in public/ — callers size the box with `aspect-[480/267]`. */
export const LOGO_ASPECT = "aspect-[480/267]";

/**
 * Ashwin Creations logo (purple / slate-blue mark, gold "CREATIONS").
 * `variant="light"` is for dark backgrounds and swaps to the version drawn for black,
 * whose purple and slate are brighter — never invert the colour logo.
 */
export function Logo({
  variant = "dark",
  contain = true,
  className,
}: {
  variant?: "dark" | "light";
  /** Show the whole logo (default). false crops it to fill the box. */
  contain?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden shrink-0", LOGO_ASPECT, className)}>
      <Image
        src={variant === "light" ? "/ashwin-creations-logo-dark.png" : "/ashwin-creations-logo.png"}
        alt="Ashwin Creations"
        fill
        priority
        sizes="320px"
        className={contain ? "object-contain" : "object-cover"}
      />
    </div>
  );
}
