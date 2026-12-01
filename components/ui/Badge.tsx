import { cn } from "@/lib/utils";

type BadgeVariant = "burgundy" | "navy" | "muted" | "success" | "warning";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  burgundy: "bg-[#720000]/15 text-[#E8938C] border border-[#720000]/20",
  navy: "bg-white/10 text-[#FBFAF4] border border-white/20",
  muted: "bg-[#BCAF9F]/15 text-[#BCAF9F] border border-[#BCAF9F]/20",
  success: "bg-green-500/15 text-green-400 border border-green-500/20",
  warning: "bg-amber-500/15 text-amber-300 border border-amber-500/20",
};

export function Badge({ children, variant = "burgundy", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-xs font-medium rounded",
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
