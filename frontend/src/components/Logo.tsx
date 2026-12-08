import { useId } from "react";

import { cn } from "@/lib/utils";

/** Original mark: a shield containing two interlocked chain links (registry + protection). */
export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8", className)}>
      <defs>
        <linearGradient id={gradientId} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.5 4.5 7v8.2c0 7 4.9 12.4 11.5 14.3 6.6-1.9 11.5-7.3 11.5-14.3V7L16 2.5Z"
        className="fill-card-solid"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="9.2" y="13.2" width="8" height="5.6" rx="2.8" stroke={`url(#${gradientId})`} strokeWidth="2" />
      <rect x="14.8" y="13.2" width="8" height="5.6" rx="2.8" stroke={`url(#${gradientId})`} strokeWidth="2" />
    </svg>
  );
}
