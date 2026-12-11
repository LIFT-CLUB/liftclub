import Link from "next/link";
import { CarIcon } from "./icons";

export function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
    >
      <span className="grid size-9 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-700/30">
        <CarIcon className="size-5" />
      </span>
      <span
        className={`text-lg font-semibold tracking-tight ${
          tone === "light" ? "text-white" : "text-slate-900"
        }`}
      >
        LiftClub
      </span>
    </Link>
  );
}
