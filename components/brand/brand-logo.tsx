import { cn } from "@/lib/utils";

/**
 * Prototype mark (requested: simple SVG, no text). A leaf whose midrib is a
 * circuit trace ending in a sensor node, sitting on a water drop's curve:
 * plant + water + IoT in one shape. Identity for the prototype only.
 */
export function BrandLogo({ className, title = "Smart Farming TOGA Tulip" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label={title} className={cn("size-10", className)}>
      <rect width="48" height="48" rx="12" fill="var(--primary)" />
      {/* water drop silhouette */}
      <path
        d="M24 9c5.6 7 10.5 12.6 10.5 19A10.5 10.5 0 0 1 13.5 28C13.5 21.6 18.4 16 24 9Z"
        fill="#ffffff"
        opacity="0.18"
      />
      {/* leaf */}
      <path d="M15 34c0-10.5 7.6-17.5 19-18-0.6 11.6-7.6 18.6-19 18Z" fill="#ffffff" />
      {/* circuit-trace midrib with a node */}
      <path
        d="M17.5 31.5 24 25h4.5l2.8-2.8"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31.6" cy="21.9" r="1.9" fill="var(--primary)" />
    </svg>
  );
}
