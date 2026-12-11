import { AlertTriangle, CheckCircle2, Info, Lightbulb, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "warning" | "success" | "tip";

const STYLES: Record<Tone, { box: string; icon: LucideIcon }> = {
  info: { box: "bg-primary-subtle text-primary-emphasis border-primary/20", icon: Info },
  warning: { box: "bg-warning-subtle text-warning-emphasis border-warning/40", icon: AlertTriangle },
  success: { box: "bg-success-subtle text-success-emphasis border-success/30", icon: CheckCircle2 },
  tip: { box: "bg-gold-soft text-accent-foreground border-gold/30", icon: Lightbulb },
};

/** A short, friendly message box: tips, warnings, confirmations. */
export function Notice({ tone = "info", title, children, action, className }: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const { box, icon: Icon } = STYLES[tone];
  return (
    <div role={tone === "warning" ? "alert" : "note"} className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm animate-fade-in", box, className)}>
      <Icon className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
      <div className="flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
