"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode, ReceiptIndianRupee, Smartphone } from "lucide-react";
import { FormField } from "@/components/app/form-field";
import { Notice } from "@/components/app/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { formatMoney } from "@/lib/format";

interface PaymentInfo {
  upiId: string;
  payeeName: string;
  demo: boolean;
}

/** Standard UPI payment link; every UPI app understands it (as a QR code or tapped on a phone). */
function upiLink(info: PaymentInfo, amount: number, note: string) {
  const params = new URLSearchParams({ pa: info.upiId, pn: info.payeeName, am: amount.toFixed(2), cu: "INR", tn: note });
  return `upi://pay?${params.toString()}`;
}

/**
 * "Scan to pay" for the booking amount: QR code + amount + UPI ID, then the guest types the
 * 12-digit UPI reference (UTR) from their payment app. Staff check it later and mark it paid.
 */
export function PaymentScanner({
  amount,
  areaName,
  value,
  onChange,
  error,
  onBlur,
}: {
  amount: number;
  areaName: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  onBlur?: () => void;
}) {
  const { data: info, error: infoError } = useApi<PaymentInfo>("/api/public/payment-info");
  const [qr, setQr] = useState<{ link: string; dataUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const link = info ? upiLink(info, amount, `Table booking - ${areaName}`) : null;

  useEffect(() => {
    if (!link) return;
    let cancelled = false;
    QRCode.toDataURL(link, { width: 240, margin: 1, color: { dark: "#14224f", light: "#ffffff" } }).then(
      (dataUrl) => !cancelled && setQr({ link, dataUrl }),
      () => !cancelled && setQr(null),
    );
    return () => {
      cancelled = true;
    };
  }, [link]);

  if (infoError) return <Notice tone="warning">{infoError}</Notice>;

  return (
    <div className="grid gap-4 rounded-2xl border-2 border-gold/40 bg-gold-soft/40 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-gold-soft p-2 text-gold"><ReceiptIndianRupee className="size-5" aria-hidden="true" /></span>
        <div>
          <p className="font-semibold">Pay the booking amount to confirm</p>
          <p className="text-sm text-muted-foreground">This {formatMoney(amount)} is deducted from your final bill.</p>
        </div>
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-[auto_1fr]">
        <div className="mx-auto rounded-xl border bg-white p-2 shadow-sm">
          {qr && qr.link === link ? (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing to optimise
            <img src={qr.dataUrl} width={180} height={180} alt={`UPI QR code to pay ${formatMoney(amount)} to ${info?.payeeName}`} />
          ) : (
            <Skeleton className="size-[180px]" />
          )}
        </div>
        <div className="grid gap-2 text-sm">
          <p className="text-3xl font-bold text-primary-emphasis tabular-nums">{formatMoney(amount)}</p>
          <p className="flex items-center gap-1.5"><QrCode className="size-4 text-gold" aria-hidden="true" /> Scan with any UPI app (Google Pay, PhonePe, Paytm, BHIM…)</p>
          {info && (
            <p className="flex flex-wrap items-center gap-1.5">
              Pay to <strong>{info.payeeName}</strong> · <code className="rounded bg-card px-1.5 py-0.5">{info.upiId}</code>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Copy UPI ID"
                onClick={async () => { await navigator.clipboard?.writeText(info.upiId); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              </Button>
            </p>
          )}
          {link && (
            <Button asChild variant="outline" size="sm" className="w-fit sm:hidden">
              <a href={link}><Smartphone aria-hidden="true" /> Pay with UPI app</a>
            </Button>
          )}
        </div>
      </div>

      {info?.demo && (
        <Notice tone="warning" title="Demo payment details">
          No real UPI ID is set yet, so this QR code cannot receive money. For a demo, type any 12 digits below (e.g. 123456789012).
        </Notice>
      )}

      <FormField id="g-utr" label="UPI reference number (UTR)" required error={error} onBlur={onBlur}
        hint="After paying, your UPI app shows a 12-digit reference number. Type it here.">
        {(p) => (
          <Input {...p} inputMode="numeric" autoComplete="off" maxLength={14} placeholder="e.g. 412345678901"
            value={value} onChange={(e) => onChange(e.target.value)} className="h-11 text-base tracking-wider" />
        )}
      </FormField>
    </div>
  );
}
