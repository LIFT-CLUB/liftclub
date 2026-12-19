"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reviewDriverDocument, type DriverVerificationRecord, type ReviewDecision, type VerificationDocument } from "@/lib/admin/actions";

export function ReviewQueue({ drivers }: { drivers: DriverVerificationRecord[] }) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Driver verification</h1>
        <p className="mt-2 text-slate-600">Review identity, licence, and profile documents. Rejected documents require a reason.</p>
      </div>
      {drivers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No driver documents are waiting for review.</p>
      ) : (
        <div className="space-y-5">
          {drivers.map((driver) => (
            <article key={driver.id} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-slate-900">{driver.full_name || "Driver"}</h2>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold capitalize text-amber-800">{driver.driver_status}</span>
              </div>
              <div className="mt-5 space-y-4">
                {driver.documents.map((document) => <DocumentReview key={document.id} document={document} />)}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function DocumentReview({ document }: { document: VerificationDocument }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function review(decision: ReviewDecision) {
    setIsPending(true);
    const result = await reviewDriverDocument(document.id, decision, reason);
    setIsPending(false);
    setMessage(result.message ?? null);
    if (result.status === "success") router.refresh();
  }

  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium capitalize text-slate-900">{document.document_type.replaceAll("_", " ")}</p>
          <p className="text-sm text-slate-600">{document.file_name}</p>
          <p className="mt-1 text-xs text-slate-400">Uploaded {new Date(document.uploaded_at).toLocaleString()}</p>
          {document.rejection_reason && <p className="mt-2 text-sm text-red-700">Previous reason: {document.rejection_reason}</p>}
        </div>
        <a href={document.signed_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-700 underline underline-offset-2">Open secure preview</a>
      </div>
      <label className="mt-4 block text-sm font-medium text-slate-700">
        Rejection reason (required to reject)
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </label>
      {message && <p role="status" className={`mt-2 text-sm ${message.includes("could not") || message.includes("required") ? "text-red-700" : "text-emerald-700"}`}>{message}</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => void review("approve")} disabled={isPending} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Approve
        </button>
        <button type="button" onClick={() => void review("reject")} disabled={isPending || !reason.trim()} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50">
          Reject
        </button>
      </div>
    </div>
  );
}
