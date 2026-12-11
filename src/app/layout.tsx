import type { Metadata, Viewport } from "next";
import { Karla, Playfair_Display } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const body = Karla({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display", weight: ["600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Shradha · The Saffron Room: book a table", template: "%s · Shradha" },
  description: "Book a table online in under a minute. Staff manage bookings, seating and the waiting list in one place.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14224f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. ColorZilla adds cz-shortcut-listen) put their own
    // attributes on <html>/<body> before React loads. This only ignores attribute differences on these two
    // elements, one level deep; mismatches inside the app are still reported.
    <html lang="en" className={`h-full antialiased ${body.variable} ${display.variable}`} suppressHydrationWarning>
      <body className="min-h-full font-sans" suppressHydrationWarning>
        <TooltipProvider>
          {children}
        </TooltipProvider>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
