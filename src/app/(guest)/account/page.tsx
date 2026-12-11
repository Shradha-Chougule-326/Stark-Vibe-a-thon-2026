import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientOnly } from "@/components/app/client-only";
import { DeniedNotice } from "@/components/app/denied-notice";
import { ListSkeleton } from "@/components/app/states";
import { AccountView } from "@/components/guest/account-view";

export const metadata: Metadata = { title: "My bookings" };

export default function AccountPage() {
  return (
    <>
      <DeniedNotice />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <ClientOnly fallback={<ListSkeleton rows={3} />}>
          <AccountView />
        </ClientOnly>
      </Suspense>
    </>
  );
}
