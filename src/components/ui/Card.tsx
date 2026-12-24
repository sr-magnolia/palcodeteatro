import { type HTMLAttributes, forwardRef } from "react";
// Posters are short-lived pre-signed S3 URLs; a plain <img> avoids image-optimizer caching of them.

// ---------------------------------------------------------------------------
// Base Card
// ---------------------------------------------------------------------------

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Remove the default padding. */
  noPadding?: boolean;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ noPadding = false, className = "", children, ...rest }, ref) => {
    return (
      <div
        ref={ref}
        className={[
          "rounded-lg border border-palco-border bg-palco-surface shadow-lg",
          noPadding ? "" : "p-4",
          className,
        ].join(" ")}
        {...rest}
      >
        {children}
      </div>
    );
  },
);

Card.displayName = "Card";

// ---------------------------------------------------------------------------
// PlayCard — card specifically styled for a theater play / production
// ---------------------------------------------------------------------------

interface PlayCardProps {
  title: string;
  /** Country or region label displayed as region tag */
  regionLabel?: React.ReactNode;
  /** Average star rating string, e.g. "4.5" */
  rating?: string;
  /** URL of the production image */
  imageUrl?: string;
  /** Alt text for the image */
  imageAlt?: string;
  onClick?: () => void;
  className?: string;
}

export function PlayCard({
  title,
  regionLabel,
  rating,
  imageUrl,
  imageAlt,
  onClick,
  className = "",
}: PlayCardProps) {
  return (
    <Card
      noPadding
      className={[
        "group overflow-hidden transition-transform duration-200 hover:scale-[1.02] hover:border-palco-gold/40",
        onClick ? "cursor-pointer" : "",
        className,
      ].join(" ")}
      onClick={onClick}
    >
      {/* Image */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-palco-surface-2">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={imageAlt ?? title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-700">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z"
              />
            </svg>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <h3 className="truncate font-serif text-sm font-semibold text-white leading-snug">
          {title}
        </h3>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {regionLabel && <div className="shrink-0">{regionLabel}</div>}
          {rating && (
            <span className="ml-auto flex items-center gap-1 text-xs text-palco-gold">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5"
              >
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              {rating}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
