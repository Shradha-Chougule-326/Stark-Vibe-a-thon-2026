import { RESTAURANT } from "@/lib/restaurant-config";
import { cn } from "@/lib/utils";

/** The Shradha mark: gold tile, cloche (serving dome) and a serif "S". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={`${RESTAURANT.hotelName} logo`} className={cn("size-10 shrink-0", className)}>
      <defs>
        <linearGradient id="shradha-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e7c25a" />
          <stop offset="1" stopColor="#b8860b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#shradha-gold)" />
      <rect x="3" y="3" width="58" height="58" rx="13" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      {/* cloche */}
      <path d="M20 22a12 9 0 0 1 24 0Z" fill="#14224f" />
      <rect x="17" y="22" width="30" height="2.6" rx="1.3" fill="#14224f" />
      <circle cx="32" cy="11.5" r="2.2" fill="#14224f" />
      {/* monogram */}
      <text x="32" y="53" textAnchor="middle" fontFamily="'Playfair Display', Georgia, serif" fontWeight="700" fontSize="28" fill="#14224f">
        S
      </text>
    </svg>
  );
}

/** Mark + hotel name (+ restaurant name). `tone` sets the text colour for dark or light backgrounds. */
export function Logo({ tone = "dark", subtitle = true, className }: { tone?: "dark" | "light"; subtitle?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="leading-tight">
        <span className={cn("block font-heading text-xl font-bold tracking-wide", tone === "dark" ? "text-white" : "text-primary-emphasis")}>
          {RESTAURANT.hotelName}
        </span>
        {subtitle && (
          <span className={cn("block text-xs uppercase tracking-[0.18em]", tone === "dark" ? "text-sidebar-primary" : "text-gold")}>
            {RESTAURANT.name}
          </span>
        )}
      </span>
    </span>
  );
}
