"use client";

import { useActionState } from "react";
import { addTrustedContact, removeTrustedContact, type SafetyIncident, type TrustedContact } from "@/lib/safety/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { TrashIcon } from "@/app/_components/icons";

export function TrustedContactsManager({
  contacts,
  incidents,
}: {
  contacts: TrustedContact[];
  incidents: SafetyIncident[];
}) {
  const [state, action, isPending] = useActionState(addTrustedContact, {});

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Safety and trusted contacts</h1>
        <p className="mt-2 text-slate-600">Save people you trust so you can choose to share trip details with them.</p>
      </div>

      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Add a trusted contact</h2>
        <p className="mt-1 text-sm text-slate-600">Contact details are private to your account and are not shared with drivers.</p>
        <form action={action} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700">Name</label>
            <input id="contact-name" name="name" required maxLength={80} autoComplete="name" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
            {state.errors?.name && <p className="mt-1 text-sm text-red-600">{state.errors.name}</p>}
          </div>
          <div>
            <label htmlFor="contact-phone" className="block text-sm font-medium text-slate-700">Mobile number</label>
            <input id="contact-phone" name="phone" type="tel" required autoComplete="tel" placeholder="082 123 4567" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
            {state.errors?.phone && <p className="mt-1 text-sm text-red-600">{state.errors.phone}</p>}
          </div>
          <div className="sm:col-span-2">
            <button type="submit" disabled={isPending} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
              {isPending ? "Saving..." : "Save contact"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Your contacts</h2>
        {contacts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">You haven&apos;t added any trusted contacts yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {contacts.map((contact) => <ContactRow key={contact.id} contact={contact} />)}
          </ul>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Your safety reports</h2>
        {incidents.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">You have not sent a safety report.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {incidents.map((incident) => (
              <li key={incident.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium capitalize text-slate-900">{incident.category.replaceAll("_", " ")}</p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-600">{incident.status}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{incident.description}</p>
                <time className="mt-2 block text-xs text-slate-400" dateTime={incident.created_at}>
                  {new Date(incident.created_at).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-950">
        <h2 className="font-semibold">Need urgent help?</h2>
        <p className="mt-1 text-sm">Call emergency services directly. LiftClub reports do not contact emergency services.</p>
        <a href="tel:112" className="mt-3 inline-flex rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800">Call 112</a>
      </div>
    </section>
  );
}

function ContactRow({ contact }: { contact: TrustedContact }) {
  const [state, action, isPending] = useActionState(removeTrustedContact, {});

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div>
        <p className="font-medium text-slate-900">{contact.name}</p>
        <p className="text-sm text-slate-600">{contact.phone}</p>
        {state.message && <p className={`mt-1 text-sm ${state.status === "success" ? "text-emerald-700" : "text-red-600"}`}>{state.message}</p>}
      </div>
      <form action={action}>
        <input type="hidden" name="contactId" value={contact.id} />
        <button type="submit" disabled={isPending} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <TrashIcon className="size-4" />{isPending ? "Removing..." : "Remove"}
        </button>
      </form>
    </li>
  );
}
