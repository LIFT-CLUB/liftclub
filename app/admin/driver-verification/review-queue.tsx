"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  reviewDriverDocument,
  reviewVehicleComplianceDocument,
  type DriverVerificationRecord,
  type DocumentReviewEvent,
  type ReviewDecision,
  type VehicleComplianceReview,
  type VerificationDocument,
} from "@/lib/admin/actions";

export function ReviewQueue({
  drivers,
  vehicleDocuments,
}: {
  drivers: DriverVerificationRecord[];
  vehicleDocuments: VehicleComplianceReview[];
}) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Driver verification</h1>
        <p className="mt-2 text-slate-600">Review each document separately. Requesting a clearer replacement keeps the driver application under review.</p>
      </div>
      <div>
        <h2 className="mb-3 text-xl font-bold text-slate-900">Driver identity documents</h2>
        {drivers.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No driver identity documents are waiting for review.</p>
        ) : (
          <div className="space-y-5">
            {drivers.map((driver) => (
              <article key={driver.id} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-semibold text-slate-900">{driver.full_name || "Driver"}</h3>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold capitalize text-amber-800">{driver.driver_status}</span>
                </div>
                <div className="mt-5 space-y-4">
                  {driver.documents.map((document) => <DocumentReview key={document.id} document={document} />)}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      <div>
        <h2 className="mb-3 text-xl font-bold text-slate-900">Vehicle compliance documents</h2>
        {vehicleDocuments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">No vehicle documents are waiting for review.</p>
        ) : (
          <div className="space-y-4">
            {vehicleDocuments.map((document) => <VehicleDocumentReview key={document.id} document={document} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function DocumentReview({ document }: { document: VerificationDocument }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ text: string; tone: "error" | "success" } | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function review(decision: ReviewDecision) {
    setIsPending(true);
    const result = await reviewDriverDocument(document.id, decision, reason);
    setIsPending(false);
    setMessage(result.message ? {
      text: result.message,
      tone: result.status === "success" ? "success" : "error",
    } : null);
    if (result.status === "success") router.refresh();
  }

  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium capitalize text-slate-900">{document.document_type.replaceAll("_", " ")}</p>
          <DocumentStatus reviewedAt={document.reviewed_at} rejectionReason={document.rejection_reason} />
          <p className="text-sm text-slate-600">{document.file_name}</p>
          <p className="mt-1 text-xs text-slate-400">Uploaded {new Date(document.uploaded_at).toLocaleString()}</p>
          {document.rejection_reason && <p className="mt-2 text-sm text-red-700">Rejection reason: {document.rejection_reason}</p>}
          {document.review_note && <p className="mt-2 text-sm text-amber-800">Replacement requested: {document.review_note}</p>}
          <ReviewHistory events={document.review_history} />
        </div>
        <DocumentPreview documentName={document.file_name} url={document.signed_url} />
      </div>
      <label className="mt-4 block text-sm font-medium text-slate-700">
        Feedback (required for rejection or replacement request)
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </label>
      {message && <p role="status" className={`mt-2 text-sm ${message.tone === "error" ? "text-red-700" : "text-emerald-700"}`}>{message.text}</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => void review("approve")} disabled={isPending} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Approve
        </button>
        <button type="button" onClick={() => void review("reject")} disabled={isPending || !reason.trim()} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50">
          Reject
        </button>
        <button type="button" onClick={() => void review("request_replacement")} disabled={isPending || !reason.trim()} className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-50">
          Request clearer image / replacement
        </button>
      </div>
    </div>
  );
}

function VehicleDocumentReview({ document }: { document: VehicleComplianceReview }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ text: string; tone: "error" | "success" } | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function review(decision: ReviewDecision) {
    setIsPending(true);
    const result = await reviewVehicleComplianceDocument(document.id, decision, reason);
    setIsPending(false);
    setMessage(result.message ? {
      text: result.message,
      tone: result.status === "success" ? "success" : "error",
    } : null);
    if (result.status === "success") router.refresh();
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{document.vehicle_name} · {document.registration_number}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {document.driver_name || "Driver"} · {document.document_type.replaceAll("_", " ")}
            {document.registration_document_type
              ? ` · ${document.registration_document_type === "green_book" ? "Green Book" : "Smart Card"}`
              : ""}
            {document.checklist_item ? ` · ${document.checklist_item}` : ""}
          </p>
          <DocumentStatus reviewedAt={document.reviewed_at} rejectionReason={document.rejection_reason} />
          <p className="text-sm text-slate-600">{document.file_name}</p>
          <p className="mt-1 text-xs text-slate-400">Uploaded {new Date(document.uploaded_at).toLocaleString()}</p>
          {document.document_date && <p className="text-xs text-slate-500">Certificate date: {document.document_date}</p>}
          {document.expires_on && <p className="text-xs text-slate-500">Expires: {document.expires_on}</p>}
          {document.checked_at && <p className="text-xs text-slate-500">Checklist photo submitted: {new Date(document.checked_at).toLocaleString()}</p>}
          {document.rejection_reason && <p className="mt-2 text-sm text-red-700">Rejection reason: {document.rejection_reason}</p>}
          {document.review_note && <p className="mt-2 text-sm text-amber-800">Replacement requested: {document.review_note}</p>}
          <ReviewHistory events={document.review_history} />
        </div>
        <DocumentPreview documentName={document.file_name} url={document.signed_url} />
      </div>
      <label className="mt-4 block text-sm font-medium text-slate-700">
        Feedback (required for rejection or replacement request)
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </label>
      {message && <p role="status" className={`mt-2 text-sm ${message.tone === "error" ? "text-red-700" : "text-emerald-700"}`}>{message.text}</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => void review("approve")} disabled={isPending} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Approve
        </button>
        <button type="button" onClick={() => void review("reject")} disabled={isPending || !reason.trim()} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50">
          Reject
        </button>
        <button type="button" onClick={() => void review("request_replacement")} disabled={isPending || !reason.trim()} className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-50">
          Request clearer image / replacement
        </button>
      </div>
    </article>
  );
}

function DocumentStatus({
  reviewedAt,
  rejectionReason,
}: {
  reviewedAt: string | null;
  rejectionReason: string | null;
}) {
  const status = rejectionReason ? "Rejected" : reviewedAt ? "Approved" : "Pending";
  const tone = rejectionReason
    ? "bg-red-100 text-red-800"
    : reviewedAt
      ? "bg-emerald-100 text-emerald-800"
      : "bg-amber-100 text-amber-800";

  return <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{status}</span>;
}

function ReviewHistory({ events }: { events: DocumentReviewEvent[] }) {
  if (events.length === 0) return null;
  return (
    <details className="mt-2 text-xs text-slate-600">
      <summary className="cursor-pointer font-medium">Review history ({events.length})</summary>
      <ul className="mt-2 space-y-1.5">
        {events.map((event, index) => (
          <li key={`${event.created_at}-${index}`}>
            {event.decision.replaceAll("_", " ")} · {new Date(event.created_at).toLocaleString()} · admin {event.reviewed_by}
            {event.note ? ` — ${event.note}` : ""}
          </li>
        ))}
      </ul>
    </details>
  );
}

function DocumentPreview({ documentName, url }: { documentName: string; url: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const isPdf = documentName.toLowerCase().endsWith(".pdf");

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="text-sm font-semibold text-brand-700 underline underline-offset-2"
      >
        Inspect and zoom
      </button>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true" aria-label={`Document preview: ${documentName}`}>
          <div className="flex max-h-full w-full max-w-6xl flex-col rounded-2xl bg-white p-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <h2 className="min-w-0 truncate font-semibold text-slate-900">{documentName}</h2>
              <div className="flex items-center gap-2">
                {!isPdf && (
                  <>
                    <button type="button" onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))} className="rounded border border-slate-300 px-3 py-1 text-sm" aria-label="Zoom out">−</button>
                    <span className="text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
                    <button type="button" onClick={() => setZoom((value) => Math.min(3, value + 0.25))} className="rounded border border-slate-300 px-3 py-1 text-sm" aria-label="Zoom in">+</button>
                    <button type="button" onClick={() => setZoom(1)} className="rounded border border-slate-300 px-3 py-1 text-sm">Reset</button>
                  </>
                )}
                <a href={url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-700 underline">Open original</a>
                <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white">Close</button>
              </div>
            </div>
            <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-lg bg-slate-100 p-3 text-center">
              {isPdf ? (
                <iframe title={`Document preview: ${documentName}`} src={url} className="h-[75vh] w-full rounded bg-white" />
              ) : (
                <Image
                  src={url}
                  alt={`Full-size document: ${documentName}`}
                  className="mx-auto h-auto max-w-none origin-top"
                  width={1600}
                  height={1200}
                  unoptimized
                  style={{ width: `${zoom * 100}%` }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
