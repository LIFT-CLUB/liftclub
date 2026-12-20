import type { ReactNode } from "react";
import { UserIcon } from "@/app/_components/icons";

export function AuthCard({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/70 bg-white/85 p-5 shadow-2xl shadow-indigo-950/15 backdrop-blur-2xl sm:p-7">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-linear-to-br from-fuchsia-400 via-violet-500 to-blue-500 text-white shadow-lg shadow-violet-500/30">
        <UserIcon className="size-7" />
      </div>
      <h2 className="mt-3 text-center text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
      {intro && <p className="mt-1.5 text-center text-sm text-slate-600">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}
