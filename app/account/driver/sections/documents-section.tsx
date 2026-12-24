"use client";

import { useActionState, useEffect, useState } from "react";
import { uploadDocument, deleteDocument, type DocumentType } from "@/lib/documents/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { CheckIcon, UploadIcon, FileIcon, TrashIcon, CameraIcon, IdCardIcon, LicenceIcon } from "@/app/_components/icons";

type DocumentInfo = {
  document_type: DocumentType;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  review_note: string | null;
};

type Props = {
  documents: DocumentInfo[];
  driverStatus: string;
};

const DOCUMENT_REQUIREMENTS: Array<{
  type: DocumentType;
  label: string;
  description: string;
  icon: typeof IdCardIcon;
}> = [
  { type: "id_document", label: "ID or Passport", description: "A clear photo of your South African ID or passport.", icon: IdCardIcon },
  { type: "drivers_licence", label: "Driver&apos;s Licence", description: "Your valid driver&apos;s licence. Include both sides if it&apos;s a card.", icon: LicenceIcon },
  { type: "profile_photo", label: "Driver photo (required)", description: "Upload a clear headshot of yourself. JPEG, PNG, or WebP only.", icon: CameraIcon },
];

export function DocumentsSection({ documents, driverStatus }: Props) {
  const [docs, setDocs] = useState<Map<DocumentType, DocumentInfo>>(() => {
    const map = new Map();
    documents.forEach((doc) => map.set(doc.document_type, doc));
    return map;
  });

  const [uploadState, uploadAction, isUploading] = useActionState(uploadDocument, {});

  useEffect(() => {
    if (uploadState.status === "success" && uploadState.uploaded) {
      const entry = Object.entries(uploadState.uploaded)[0];
      if (entry) {
        const [docType, info] = entry as [DocumentType, { path: string; name: string }];
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDocs((prev) => {
          const next = new Map(prev);
          next.set(docType, {
            document_type: docType,
            file_name: info.name,
            uploaded_at: new Date().toISOString(),
            reviewed_at: null,
            rejection_reason: null,
            review_note: null,
          });
          return next;
        });
      }
    }
  }, [uploadState.status, uploadState.uploaded]);

  const isApproved = driverStatus === "approved";
  const isPending = driverStatus === "pending";
  const allUploaded = DOCUMENT_REQUIREMENTS.every((req) => docs.has(req.type));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Verification Documents</h2>
        <p className="mt-1 text-sm text-slate-600">Upload your documents. We review them within 24 to 48 hours.</p>
      </div>

      {isApproved && (
        <Alert tone="success">
          <p className="font-medium">You&apos;re verified</p>
          <p className="mt-0.5 text-sm">Your documents have been approved.</p>
        </Alert>
      )}

      {isPending && (
        <Alert tone="info">
          <p className="font-medium">Under review</p>
          <p className="mt-0.5 text-sm">We&apos;re checking your documents. This usually takes 24 to 48 hours.</p>
        </Alert>
      )}

      {uploadState.message && <Alert tone={uploadState.status === "success" ? "success" : "error"}>{uploadState.message}</Alert>}

      <div className="space-y-4">
        {DOCUMENT_REQUIREMENTS.map((req) => {
          const existingDoc = docs.get(req.type);
          const hasError = uploadState.errors?.[req.type];
          const Icon = req.icon;

          return (
            <div key={req.type} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50">
                  <Icon className="size-5 text-brand-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-slate-900">{req.label}</h3>
                    {existingDoc && !existingDoc.reviewed_at && !existingDoc.rejection_reason && !existingDoc.review_note && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Pending</span>
                    )}
                    {existingDoc?.reviewed_at && !existingDoc.rejection_reason && (
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        <CheckIcon className="mr-1 size-3" />Approved
                      </span>
                    )}
                    {existingDoc?.rejection_reason && (
                      <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">Rejected</span>
                    )}
                    {existingDoc?.review_note && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Replacement requested</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500">{req.description}</p>

                  {existingDoc && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                      <FileIcon className="size-4 text-slate-400" />
                      <span className="truncate">{existingDoc.file_name}</span>
                    </div>
                  )}

                  {existingDoc?.rejection_reason && (
                    <p className="mt-2 text-sm text-red-700">Rejection reason: {existingDoc.rejection_reason}</p>
                  )}
                  {existingDoc?.review_note && (
                    <p className="mt-2 text-sm text-amber-800">
                      Please update this document: {existingDoc.review_note}
                    </p>
                  )}

                  {hasError && <p className="mt-2 text-sm text-red-600">{hasError}</p>}

                  {(!existingDoc || existingDoc.rejection_reason || existingDoc.review_note) && !isApproved && (
                    <form action={uploadAction} className="mt-4">
                      <input type="hidden" name="documentType" value={req.type} />
                      <div className="flex items-center gap-3">
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            name="file"
                            accept={req.type === "profile_photo" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"}
                            required
                            className="sr-only"
                          />
                          <span className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50">
                            <UploadIcon className="size-4" />Choose file
                          </span>
                        </label>
                        <button type="submit" disabled={isUploading} className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
                          Upload
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">JPEG, PNG, WebP or PDF. Max 5MB.</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Make sure the whole document is in focus, well lit and glare-free, with all edges and text visible.
                      </p>
                    </form>
                  )}

                  {existingDoc && !existingDoc.reviewed_at && !isApproved && (
                    <form action={deleteDocument.bind(null, req.type) as unknown as string | ((formData: FormData) => void | Promise<void>)} className="mt-3">
                      <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600">
                        <TrashIcon className="size-4" />Remove
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!isApproved && (
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
          <div className={`flex h-8 w-8 items-center justify-center rounded-full ${allUploaded ? "bg-emerald-100" : "bg-slate-200"}`}>
            <span className={`text-sm font-medium ${allUploaded ? "text-emerald-600" : "text-slate-500"}`}>
              {DOCUMENT_REQUIREMENTS.filter((r) => docs.has(r.type)).length}/{DOCUMENT_REQUIREMENTS.length}
            </span>
          </div>
          <p className="text-sm text-slate-600">
            {allUploaded ? "All documents uploaded. We’ll review them within 24 to 48 hours." : "Upload all three documents to submit for review."}
          </p>
        </div>
      )}
    </div>
  );
}
