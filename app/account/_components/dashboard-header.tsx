import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { Logo } from "@/app/_components/logo";

type DashboardRole = "rider" | "driver" | "admin";

export function DashboardHeader({
  role,
  driverApproved = false,
}: {
  role: DashboardRole;
  driverApproved?: boolean;
}) {
  const links =
    role === "driver"
      ? [
          { href: "/account/driver/rides", label: "My rides", show: driverApproved },
        { href: "/account/rides", label: "My bookings", show: true },
          { href: "/account/driver/earnings", label: "Earnings", show: driverApproved },
          { href: "#driver-profile", label: "Driver profile", show: true },
        { href: "/account/profile", label: "My account", show: true },
          { href: "/account/notifications", label: "Notifications", show: true },
          { href: "/account/safety", label: "Safety and trusted contacts", show: true },
          { href: "/account/change-password", label: "Change password", show: true },
        ]
      : role === "admin"
        ? [
            { href: "/admin", label: "Admin dashboard", show: true },
            { href: "/admin/driver-verification", label: "Driver verification", show: true },
            { href: "/admin/incidents", label: "Safety reports", show: true },
            { href: "/account/profile", label: "My account", show: true },
            { href: "/account/change-password", label: "Change password", show: true },
          ]
        : [
            { href: "/account/rides", label: "My bookings", show: true },
            { href: "/account/notifications", label: "Notifications", show: true },
            { href: "/account/safety", label: "Safety and trusted contacts", show: true },
            { href: "/account/profile", label: "My account", show: true },
            { href: "#account-details", label: "Account details", show: true },
            { href: "/account/change-password", label: "Change password", show: true },
          ];

  const roleLabel = role === "driver" ? "Driver dashboard" : role === "admin" ? "Admin dashboard" : "Customer dashboard";

  return (
    <header className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
      <div>
        <Logo />
        <p className="ml-12 -mt-1 text-[10px] font-medium text-slate-500 sm:text-xs">
          {roleLabel}
        </p>
      </div>
      <details className="group relative">
        <summary
          aria-label="Open account menu"
          className="flex size-11 cursor-pointer list-none flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden"
        >
          <span className="h-0.5 w-5 rounded-full bg-current transition group-open:translate-y-2 group-open:rotate-45" />
          <span className="h-0.5 w-5 rounded-full bg-current transition group-open:opacity-0" />
          <span className="h-0.5 w-5 rounded-full bg-current transition group-open:-translate-y-2 group-open:-rotate-45" />
        </summary>
        <nav
          aria-label="Dashboard"
          className="absolute right-0 top-14 z-50 min-w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          {links
            .filter((link) => link.show)
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
              >
                {link.label}
              </Link>
            ))}
          <a
            href="tel:10111"
            className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"
          >
            Emergency · SAPS 10111
          </a>
          <form action={signOut} className="mt-1 border-t border-slate-100 pt-1">
            <button
              type="submit"
              className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-600 transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"
            >
              Sign out
            </button>
          </form>
        </nav>
      </details>
    </header>
  );
}
