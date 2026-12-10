import { type ButtonHTMLAttributes, forwardRef } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and disables the button while true. */
  loading?: boolean;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-palco-gold focus-visible:ring-offset-2 focus-visible:ring-offset-palco-dark disabled:cursor-not-allowed disabled:opacity-60 select-none";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-palco-gold text-palco-dark hover:bg-palco-gold-light active:scale-[0.97]",
  secondary:
    "bg-palco-surface-2 text-white border border-palco-border hover:bg-palco-border active:scale-[0.97]",
  ghost:
    "bg-transparent text-gray-300 hover:bg-palco-surface-2 hover:text-white active:scale-[0.97]",
  destructive:
    "bg-palco-crimson text-white hover:bg-palco-crimson-light active:scale-[0.97]",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      className = "",
      children,
      ...rest
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={[BASE, VARIANTS[variant], SIZES[size], className].join(" ")}
        {...rest}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
