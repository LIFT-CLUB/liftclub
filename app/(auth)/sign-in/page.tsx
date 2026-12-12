import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "../_components/auth-card";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Sign in | LiftClub",
};

export default function SignInPage() {
  return (
    <>
      <AuthCard title="Welcome back" intro="Sign in to book seats, manage your rides and see your trips.">
        <SignInForm />
      </AuthCard>
      <p className="mt-6 text-center text-sm text-slate-600">
        New to LiftClub?{" "}
        <Link href="/sign-up" className="font-semibold text-brand-700 hover:text-brand-800">
          Create an account
        </Link>
      </p>
    </>
  );
}
