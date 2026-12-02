import { cn } from "@/lib/utils";

// ============================================================
// Hand-drawn marks: a loose pen circle and a wobbly underline.
// Drawn once by hand (not perfect on purpose) and stroked in when
// they appear. pathLength=1 lets CSS draw any of them the same way.
// ============================================================

export function PenCircle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 110" fill="none" preserveAspectRatio="none" aria-hidden="true" className={cn("pen", className)}>
      <path
        pathLength={1}
        d="M24 62C17 33 92 12 163 13c74 1 128 18 124 45-4 28-78 41-149 38C68 93 13 80 21 54c5-17 41-31 96-36"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PenUnderline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 14" fill="none" preserveAspectRatio="none" aria-hidden="true" className={cn("pen", className)}>
      <path pathLength={1} d="M3 9c38-5 79 2 118-2s76-6 116 1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// Perforation between the two halves of the delegate pass.
export function Perforation({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("perforation", className)} />;
}
