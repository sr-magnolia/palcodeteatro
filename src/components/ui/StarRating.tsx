"use client";

import { useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface StarRatingProps {
  /** Current value from 0 to 5 in 0.5 increments. 0 = no rating. */
  value?: number;
  /** Called when the user selects a rating (interactive mode only). */
  onChange?: (value: number) => void;
  /** When true the component is display-only. */
  readOnly?: boolean;
  /** Number of stars. Defaults to 5. */
  count?: number;
  /** px size of each star icon. Defaults to 20. */
  starSize?: number;
  /** Additional className for the wrapper. */
  className?: string;
  /** Accessible label for screen readers. */
  "aria-label"?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Fraction of a star that should be filled: 0, 0.5, or 1. */
function fillFraction(starIndex: number, value: number): 0 | 0.5 | 1 {
  const filled = value - starIndex;
  if (filled >= 1) return 1;
  if (filled >= 0.5) return 0.5;
  return 0;
}

// ---------------------------------------------------------------------------
// Sub-component: a single star that supports full / half / empty fill
// ---------------------------------------------------------------------------

function Star({
  fill,
  size,
}: {
  fill: 0 | 0.5 | 1;
  size: number;
}) {
  const id = `half-${Math.random().toString(36).slice(2, 7)}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      width={size}
      height={size}
      aria-hidden="true"
    >
      {fill === 0.5 && (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor="#C9A84C" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"
        fill={
          fill === 1
            ? "#C9A84C"
            : fill === 0.5
              ? `url(#${id})`
              : "transparent"
        }
        stroke={fill > 0 ? "#C9A84C" : "#4B5563"}
        strokeWidth={0.5}
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function StarRating({
  value = 0,
  onChange,
  readOnly = false,
  count = 5,
  starSize = 20,
  className = "",
  "aria-label": ariaLabel,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number>(0);

  const displayValue = !readOnly && hovered > 0 ? hovered : value;

  function handleMouseMove(
    e: React.MouseEvent<HTMLButtonElement>,
    starIndex: number,
  ) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isLeft = x < rect.width / 2;
    setHovered(starIndex + (isLeft ? 0.5 : 1));
  }

  function handleClick(
    e: React.MouseEvent<HTMLButtonElement>,
    starIndex: number,
  ) {
    if (!onChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isLeft = x < rect.width / 2;
    const newValue = starIndex + (isLeft ? 0.5 : 1);
    // Clicking the same value deselects
    onChange(newValue === value ? 0 : newValue);
  }

  return (
    <div
      className={["inline-flex items-center gap-0.5", className].join(" ")}
      role={readOnly ? "img" : "group"}
      aria-label={ariaLabel ?? `${displayValue} out of ${count} stars`}
      onMouseLeave={() => setHovered(0)}
    >
      {Array.from({ length: count }, (_, i) => {
        const fill = fillFraction(i, displayValue);

        if (readOnly) {
          return <Star key={i} fill={fill} size={starSize} />;
        }

        return (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1} star${i + 1 > 1 ? "s" : ""}`}
            className="rounded-sm transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold"
            onMouseMove={(e) => handleMouseMove(e, i)}
            onClick={(e) => handleClick(e, i)}
          >
            <Star fill={fill} size={starSize} />
          </button>
        );
      })}
    </div>
  );
}
