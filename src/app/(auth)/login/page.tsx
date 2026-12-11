import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth/auth-layout";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthLayout image="/images/hotel-night.jpg" imageAlt="The hotel and its pool lit up at dusk">
      <Suspense>
        <LoginForm showDemo={process.env.SHOW_DEMO_LOGINS === "true"} />
      </Suspense>
    </AuthLayout>
  );
}
