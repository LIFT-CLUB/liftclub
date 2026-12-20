import Link from "next/link";
import { AuthCard } from "./auth-card";
import { SignInForm } from "../sign-in/sign-in-form";
import { SignUpForm } from "../sign-up/sign-up-form";

export function AuthPanels() {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-7">
      <AuthCard title="Login" intro="Sign in to manage your LiftClub trips.">
        <SignInForm />
        <p className="mt-4 text-center text-sm text-slate-600">
          New to LiftClub?{" "}
          <Link href="/sign-up" className="font-semibold text-brand-700 hover:text-brand-800">
            Create an account
          </Link>
        </p>
      </AuthCard>
      <AuthCard title="Sign Up" intro="Create your account and start sharing the ride.">
        <SignUpForm />
        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link href="/sign-in" className="font-semibold text-brand-700 hover:text-brand-800">
            Login
          </Link>
        </p>
      </AuthCard>
    </div>
  );
}
