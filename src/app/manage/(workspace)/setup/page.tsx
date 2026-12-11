import type { Metadata } from "next";
import { ClientOnly } from "@/components/app/client-only";
import { ListSkeleton } from "@/components/app/states";
import { SetupView } from "@/components/views/setup-view";

export const metadata: Metadata = { title: "Tables & areas" };

export default function SetupPage() {
  return (
    <ClientOnly fallback={<ListSkeleton rows={6} />}>
      <SetupView />
    </ClientOnly>
  );
}
