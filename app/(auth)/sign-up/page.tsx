import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "../_components/auth-card";
import { SignUpForm } from "./sign-up-form";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Create an account | LiftClub",
};

export const instant = false;

export default async function SignUpPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (claims?.claims.sub) redirect("/account");

  return (
    <>
      <AuthCard title="Create your account" intro="Join commuters sharing the ride and the cost.">
        <SignUpForm />
      </AuthCard>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
        <span className="mx-2 text-slate-400">·</span>
        <Link href="/forgot-password" className="font-semibold text-brand-700 hover:text-brand-800">
          Forgot password?
        </Link>
      </p>
    </>
  );
}
