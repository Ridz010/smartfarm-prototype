import { TbAlertOctagon, TbAlertTriangle, TbCircleCheck, TbCircleDashed } from "react-icons/tb";
import { LEVEL_LABEL, type Level } from "@/lib/domain/status";
import { cn } from "@/lib/utils";

const STYLE: Record<Level, string> = {
  aman: "bg-ok-soft text-ok",
  cek: "bg-warn-soft text-warn",
  bahaya: "bg-danger-soft text-danger",
  idle: "bg-muted text-muted-foreground",
};

const ICON: Record<Level, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  aman: TbCircleCheck,
  cek: TbAlertTriangle,
  bahaya: TbAlertOctagon,
  idle: TbCircleDashed,
};

/** Status is never colour alone: every badge carries an icon and a word. */
export function StatusBadge({
  level,
  label,
  className,
  size = "md",
}: {
  level: Level;
  label?: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const Icon = ICON[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        STYLE[level],
        className,
      )}
    >
      <Icon aria-hidden className={size === "sm" ? "size-3.5" : "size-4"} />
      {label ?? LEVEL_LABEL[level]}
    </span>
  );
}

export const LEVEL_TEXT: Record<Level, string> = {
  aman: "text-ok",
  cek: "text-warn",
  bahaya: "text-danger",
  idle: "text-muted-foreground",
};

export const LEVEL_FILL: Record<Level, string> = {
  aman: "var(--primary)",
  cek: "var(--warn-mark)",
  bahaya: "var(--danger-mark)",
  idle: "var(--idle)",
};

export function StatusDot({ level, pulse = false, className }: { level: Level; pulse?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-flex size-2.5", className)}>
      {pulse && (
        <span
          className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden"
          style={{ background: LEVEL_FILL[level], animationDuration: "2.4s", animationIterationCount: 2 }}
        />
      )}
      <span className="relative inline-flex size-2.5 rounded-full" style={{ background: LEVEL_FILL[level] }} />
    </span>
  );
}
