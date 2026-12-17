import { BanknoteIcon, CheckIcon, FlagIcon, LockIcon, PhoneIcon, ShieldCheckIcon, StarIcon } from "./icons";

const safety = [
  { icon: ShieldCheckIcon, title: "Checked before they drive", body: "Every driver and vehicle is approved by our team before a single ride is posted." },
  { icon: LockIcon, title: "Your number stays private", body: "Your phone number is visible only to you and our admin team, never on your public profile." },
  { icon: StarIcon, title: "Two-way ratings", body: "Riders and drivers rate each other after every trip, so good behaviour is visible to all." },
  { icon: FlagIcon, title: "Report a problem", body: "Report harassment, unsafe driving, vehicle problems or no-shows. Reports go straight to our safety team." },
];

const costs = [
  { title: "One fixed per-kilometre rate", body: "R6.50 per seat-kilometre, calculated automatically from the driving route." },
  { title: "A clear fare split", body: "R4.50/km goes to the driver and R2.00/km is LiftClub's gross contribution before costs." },
  { title: "No subscription, no surge", body: "You pay per trip. Monday's price is the same as Friday's." },
  { title: "Cancel early if plans change", body: "Cancel at least 2 hours before departure so your driver can offer the seat to someone else." },
];

export function SafetyCosts() {
  return (
    <section id="safety" className="scroll-mt-16 border-t border-slate-200/70 bg-canvas py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Safety and costs, upfront.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">
            You know who is driving and what you&apos;ll pay before you ever step into
            the car.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-100 text-brand-700">
                <ShieldCheckIcon className="size-5" />
              </span>
              <h3 className="text-xl font-semibold tracking-tight text-slate-900">Safety</h3>
            </div>
            <ul className="mt-6 space-y-5">
              {safety.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3.5">
                  <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" />
                  <div>
                    <p className="font-medium text-slate-900">{title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-7 flex items-center gap-2.5 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-900">
              <PhoneIcon className="size-4 shrink-0" />
              <span>
                In an emergency, call SAPS on <strong className="font-semibold">10111</strong>.
              </span>
            </p>
          </article>

          <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                <BanknoteIcon className="size-5" />
              </span>
              <h3 className="text-xl font-semibold tracking-tight text-slate-900">Costs</h3>
            </div>
            <ul className="mt-6 space-y-5">
              {costs.map(({ title, body }) => (
                <li key={title} className="flex gap-3.5">
                  <CheckIcon className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-medium text-slate-900">{title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-7 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3">
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">Example</p>
              <div className="mt-1 flex items-center justify-between text-sm">
                <span className="text-slate-700">12 km · 2 seats × R6.50/km</span>
                <span className="font-semibold text-slate-900">R156.00</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
