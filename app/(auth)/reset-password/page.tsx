import type { Metadata } from "next";
import { AuthCard } from "../_components/auth-card";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password | LiftClub",
};

// Reached from the reset email via /auth/confirm, which signs the user in first.
export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password" intro="You'll stay signed in after you save it.">
      <ResetPasswordForm />
    </AuthCard>
  );
}
