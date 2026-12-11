import Image from "next/image";
import Link from "next/link";
import { BellRing, ShieldCheck, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/app/logo";

const HIGHLIGHTS: [LucideIcon, string, string][] = [
  [UtensilsCrossed, "Book in under a minute", "Pick a time, we choose the best table"],
  [BellRing, "Smooth service", "Staff see every table and guest live"],
  [ShieldCheck, "Safe sign-in", "Each role sees only what it needs"],
];

/** Split screen used by sign-in and sign-up: hotel photo + brand on the left, form on the right. */
export function AuthLayout({ image, imageAlt, children }: { image: string; imageAlt: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative isolate flex min-h-56 flex-col justify-between overflow-hidden p-6 text-white sm:p-10 lg:min-h-dvh">
        <Image src={image} alt={imageAlt} fill priority sizes="(min-width: 1024px) 55vw, 100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0c1638]/95 via-[#14224f]/70 to-[#14224f]/30" aria-hidden="true" />

        <Link href="/" className="w-fit rounded-lg">
          <Logo tone="dark" />
        </Link>

        <div className="mt-10 hidden max-w-lg lg:block">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sidebar-primary">Welcome</p>
          <h2 className="mt-2 text-4xl font-bold leading-tight">Great evenings start with the right table.</h2>
          <ul className="mt-8 grid gap-4">
            {HIGHLIGHTS.map(([Icon, title, text]) => (
              <li key={title} className="flex items-start gap-3">
                <span className="rounded-lg bg-white/15 p-2 backdrop-blur-sm"><Icon className="size-5" aria-hidden="true" /></span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-white/80">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-xs text-white/60">Photo: Unsplash</p>
        </div>
      </aside>

      <main id="main" className="flex items-center justify-center bg-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
