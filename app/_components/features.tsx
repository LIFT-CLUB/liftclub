import { BanknoteIcon, BellIcon, ShieldCheckIcon } from "./icons";

const exampleRides = [
  { initials: "LK", name: "Lerato K.", from: "Centurion", to: "Midrand", time: "07:30", seats: 2, price: 38, tint: "bg-violet-100 text-violet-800" },
  { initials: "DN", name: "David N.", from: "Soweto", to: "Rosebank", time: "06:50", seats: 3, price: 35, tint: "bg-amber-100 text-amber-800" },
  { initials: "TM", name: "Thabo M.", from: "Braamfontein", to: "Sandton", time: "07:45", seats: 3, price: 42, tint: "bg-brand-100 text-brand-800" },
];

const sideCards = [
  {
    icon: ShieldCheckIcon,
    tint: "bg-brand-100 text-brand-700",
    title: "Verified drivers and vehicles",
    body: "Drivers upload their licence, PrDP, ID and vehicle papers. Our team checks every document before a driver can post a ride.",
  },
  {
    icon: BanknoteIcon,
    tint: "bg-emerald-100 text-emerald-700",
    title: "One fixed price per seat",
    body: "Drivers set a whole-rand price per seat. Your price is locked in when you request, so there are no surprises at pickup.",
  },
  {
    icon: BellIcon,
    tint: "bg-amber-100 text-amber-700",
    title: "Updates as they happen",
    body: "Get notified the moment a driver accepts, declines or cancels, so you always know where your seat stands.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-16 border-y border-slate-200/70 bg-canvas py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Built around real weekday schedules.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">
            No surge pricing and no guesswork. Drivers post the trips they
            already make, and you book the seat that fits your morning.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-5">
          <article className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-3 lg:row-span-3">
            <h3 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              Rides along your corridor
            </h3>
            <p className="mt-2 max-w-lg text-slate-600">
              Search by where you start and where you work. Every ride shows the
              departure time, seats left and price per seat before you book.
            </p>

            <div className="mt-auto pt-8">
              <p className="mb-3 text-xs font-medium tracking-wide text-slate-400 uppercase">
                Example rides
              </p>
              <ul className="space-y-3">
                {exampleRides.map((ride) => (
                  <li
                    key={ride.name}
                    className="flex items-center gap-4 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3.5"
                  >
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${ride.tint}`}>
                      {ride.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">
                        {ride.from} <span className="text-slate-400">→</span> {ride.to}
                      </p>
                      <p className="text-sm text-slate-500">
                        {ride.name} · {ride.time} · {ride.seats} seats left
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-sm font-medium text-brand-700">
                      R{ride.price}
                      <span className="hidden text-slate-400 sm:inline"> / seat</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </article>

          {sideCards.map(({ icon: Icon, tint, title, body }) => (
            <article
              key={title}
              className="rounded-3xl border border-slate-200 bg-white p-6 lg:col-span-2"
            >
              <span className={`grid size-11 place-items-center rounded-xl ${tint}`}>
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
