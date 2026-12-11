import type { Metadata } from "next";
import { ClientOnly } from "@/components/app/client-only";
import { ListSkeleton } from "@/components/app/states";
import { CustomersView } from "@/components/views/customers-view";

export const metadata: Metadata = { title: "Guests" };

export default function CustomersPage() {
  return (
    <ClientOnly fallback={<ListSkeleton rows={6} />}>
      <CustomersView />
    </ClientOnly>
  );
}
