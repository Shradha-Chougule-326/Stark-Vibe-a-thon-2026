import type { Metadata } from "next";
import { ClientOnly } from "@/components/app/client-only";
import { GridSkeleton } from "@/components/app/states";
import { TodayView } from "@/components/views/today-view";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <ClientOnly fallback={<GridSkeleton count={6} />}>
      <TodayView />
    </ClientOnly>
  );
}
