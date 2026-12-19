import { TbAlertOctagon, TbRefresh } from "react-icons/tb";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** White card on the white page, separated by a hairline border only. Elevation is
 *  reserved for things that float above the page (sheets, dialogs, toasts). */
export function Panel({
  className,
  children,
  as: As = "section",
  ...rest
}: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" | "article" }) {
  return (
    <As className={cn("min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5", className)} {...rest}>
      {children}
    </As>
  );
}

export function PanelTitle({
  title,
  hint,
  action,
  id,
}: {
  /** Accepted for call-site compatibility; titles are text-only so the card
   *  content, not a decorative glyph, carries the meaning. */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-lg leading-snug font-medium text-foreground">
          {title}
        </h2>
        {hint && <p className="mt-0.5 text-[15px] text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-4 py-10 text-center", className)}>
      <span className="grid size-11 place-items-center rounded-full bg-secondary text-muted-foreground">
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="font-medium text-foreground">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Data belum bisa dimuat",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("flex flex-col items-center gap-2 px-4 py-10 text-center", className)}>
      <span className="grid size-11 place-items-center rounded-full bg-danger-soft text-danger">
        <TbAlertOctagon aria-hidden className="size-5" />
      </span>
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-2">
          <TbRefresh aria-hidden /> Muat ulang
        </Button>
      )}
    </div>
  );
}

export function PanelSkeleton({ className, lines = 3 }: { className?: string; lines?: number }) {
  return (
    <Panel className={className} aria-busy="true" aria-label="Memuat data">
      <Skeleton className="h-5 w-40" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${90 - i * 15}%` }} />
        ))}
      </div>
    </Panel>
  );
}
