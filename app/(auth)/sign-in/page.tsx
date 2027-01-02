import type { Metadata } from "next";
import { AuthPanels } from "../_components/auth-panels";

export const metadata: Metadata = {
  title: "Sign in | LiftClub",
};

export default function SignInPage() {
  return <AuthPanels />;
}
