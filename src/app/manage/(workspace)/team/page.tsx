import type { Metadata } from "next";
import { ClientOnly } from "@/components/app/client-only";
import { ListSkeleton } from "@/components/app/states";
import { TeamView } from "@/components/views/team-view";

export const metadata: Metadata = { title: "Staff accounts" };

export default function TeamPage() {
  return (
    <ClientOnly fallback={<ListSkeleton rows={4} />}>
      <TeamView />
    </ClientOnly>
  );
}
