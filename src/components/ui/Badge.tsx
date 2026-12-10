import { type HTMLAttributes } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type BadgeVariant =
  | "default"
  | "gold"
  | "crimson"
  | "success"
  | "warning"
  | "info"
  | "outline";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const VARIANTS: Record<BadgeVariant, string> = {
  default: "bg-palco-surface-2 text-gray-300 border border-palco-border",
  gold: "bg-palco-gold/15 text-palco-gold border border-palco-gold/30",
  crimson: "bg-palco-crimson/15 text-red-300 border border-palco-crimson/30",
  success: "bg-green-900/30 text-green-400 border border-green-800/40",
  warning: "bg-yellow-900/30 text-yellow-400 border border-yellow-800/40",
  info: "bg-blue-900/30 text-blue-400 border border-blue-800/40",
  outline: "bg-transparent text-gray-400 border border-gray-700",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Badge({
  variant = "default",
  className = "",
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium leading-none",
        VARIANTS[variant],
        className,
      ].join(" ")}
      {...rest}
    >
      {children}
    </span>
  );
}
