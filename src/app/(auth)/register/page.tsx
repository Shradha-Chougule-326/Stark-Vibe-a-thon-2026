import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/auth-layout";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthLayout image="/images/hotel-sunset.jpg" imageAlt="Hotel courtyard with palm trees and pool at sunset">
      <RegisterForm />
    </AuthLayout>
  );
}
