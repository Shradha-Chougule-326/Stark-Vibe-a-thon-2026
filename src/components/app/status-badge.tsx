import {
  Ban,
  CalendarCheck,
  CheckCircle2,
  CircleDashed,
  Clock,
  Hourglass,
  BellRing,
  Sparkles,
  UserX,
  Users,
  Wrench,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaymentStatus, ReservationStatus, TableStatus, WaitlistStatus } from "@/lib/types";

type Tone = "success" | "warning" | "danger" | "info" | "primary" | "neutral";

/** Bootstrap "subtle" background + "emphasis" text pairs (AA contrast). */
export const TONE_CLASSES: Record<Tone, string> = {
  success: "bg-success-subtle text-success-emphasis border-success/30",
  warning: "bg-warning-subtle text-warning-emphasis border-warning/50",
  danger: "bg-danger-subtle text-danger-emphasis border-destructive/30",
  info: "bg-info-subtle text-info-emphasis border-info/40",
  primary: "bg-primary-subtle text-primary-emphasis border-primary/30",
  neutral: "bg-neutral-subtle text-neutral-emphasis border-neutral-emphasis/20",
};

interface Meta {
  label: string;
  tone: Tone;
  icon: LucideIcon;
}

export const TABLE_STATUS_META: Record<TableStatus, Meta> = {
  available: { label: "Free", tone: "success", icon: CheckCircle2 },
  occupied: { label: "Guests seated", tone: "danger", icon: Users },
  cleaning: { label: "Being cleaned", tone: "warning", icon: Sparkles },
  out_of_service: { label: "Not in use", tone: "neutral", icon: Wrench },
};

export const RESERVATION_STATUS_META: Record<ReservationStatus, Meta> = {
  pending: { label: "Not confirmed", tone: "warning", icon: CircleDashed },
  confirmed: { label: "Confirmed", tone: "primary", icon: CalendarCheck },
  seated: { label: "Seated", tone: "info", icon: Users },
  completed: { label: "Finished", tone: "success", icon: CheckCircle2 },
  cancelled: { label: "Cancelled", tone: "neutral", icon: XCircle },
  no_show: { label: "Didn't come", tone: "danger", icon: UserX },
};

export const WAITLIST_STATUS_META: Record<WaitlistStatus, Meta> = {
  waiting: { label: "Waiting", tone: "warning", icon: Hourglass },
  notified: { label: "Called", tone: "info", icon: BellRing },
  seated: { label: "Seated", tone: "success", icon: Users },
  cancelled: { label: "Left", tone: "neutral", icon: Ban },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, Meta> = {
  not_required: { label: "No amount", tone: "neutral", icon: Ban },
  due: { label: "To pay at restaurant", tone: "warning", icon: Clock },
  submitted: { label: "Paid by UPI, to check", tone: "info", icon: BellRing },
  verified: { label: "Paid", tone: "success", icon: CheckCircle2 },
};

export function PaymentBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const meta = PAYMENT_STATUS_META[status];
  return <ToneBadge tone={meta.tone} icon={meta.icon} className={className}>{meta.label}</ToneBadge>;
}

export function ToneBadge({
  tone,
  icon: Icon = Clock,
  children,
  className,
}: {
  tone: Tone;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

export function StatusBadge({
  kind,
  status,
  className,
}:
  | { kind: "table"; status: TableStatus; className?: string }
  | { kind: "reservation"; status: ReservationStatus; className?: string }
  | { kind: "waitlist"; status: WaitlistStatus; className?: string }) {
  const meta =
    kind === "table"
      ? TABLE_STATUS_META[status]
      : kind === "reservation"
        ? RESERVATION_STATUS_META[status]
        : WAITLIST_STATUS_META[status];
  return (
    <ToneBadge tone={meta.tone} icon={meta.icon} className={className}>
      {meta.label}
    </ToneBadge>
  );
}
