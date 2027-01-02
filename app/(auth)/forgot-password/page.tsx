import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "../_components/auth-card";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Reset your password | LiftClub",
};

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthCard title="Reset your password" intro="Enter the email you signed up with and we'll send you a 6-digit code.">
        <ForgotPasswordForm />
      </AuthCard>
      <p className="mt-6 text-center text-sm text-slate-600">
        Remembered it?{" "}
        <Link href="/sign-in" className="font-semibold text-brand-700 hover:text-brand-800">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
