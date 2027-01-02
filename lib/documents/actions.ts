"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getProfileRole } from "@/lib/auth/access";

export type DocumentType = "id_document" | "drivers_licence" | "profile_photo";
export type DocumentState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<DocumentType, string>>; uploaded?: Partial<Record<DocumentType, { path: string; name: string }>> };
export type VehicleDocumentType = "vehicle_registration" | "licence_disc" | "insurance" | "roadworthy_certificate";
export type RegistrationDocumentType = "green_book" | "smart_card";
export type VehicleChecklistItem = "tyres" | "brakes" | "lights" | "seatbelts";
export type VehicleComplianceDocument = {
  id: string;
  vehicle_id: string;
  document_type: VehicleDocumentType;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  review_note: string | null;
  registration_document_type: RegistrationDocumentType | null;
  document_date: string | null;
  expires_on: string | null;
  checklist_item: VehicleChecklistItem | null;
  checked_at: string | null;
};
export type VehicleComplianceState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<"file" | "documentDate" | "expiresOn" | "registrationType", string>>;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function validateFile(file: File, documentType: DocumentType): string | null {
  if (file.size === 0) return "Please select a file.";
  if (file.size > MAX_FILE_SIZE) return "File must be smaller than 5MB.";
  if (documentType === "profile_photo" && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Your driver photo must be a JPEG, PNG, or WebP image.";
  }
  if (!ALLOWED_TYPES.includes(file.type)) return "Only JPEG, PNG, WebP and PDF files allowed.";
  return null;
}

export async function uploadDocument(_prev: DocumentState, formData: FormData): Promise<DocumentState> {
  const documentType = formData.get("documentType") as DocumentType | null;
  const file = formData.get("file") as File | null;

  if (!documentType || !["id_document", "drivers_licence", "profile_photo"].includes(documentType)) return { status: "error", message: "Invalid document type." };
  if (!file || file.size === 0) return { status: "error", errors: { [documentType]: "Choose a file to upload." } };

  const validationError = validateFile(file, documentType);
  if (validationError) return { status: "error", errors: { [documentType]: validationError } };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to upload documents." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (profile?.role !== "driver") return { status: "error", message: "Only drivers can upload documents." };

  const { data: existingDoc, error: existingDocError } = await supabase
    .from("driver_documents")
    .select("id, file_path, reviewed_at, rejection_reason, review_note")
    .eq("user_id", userId)
    .eq("document_type", documentType)
    .maybeSingle();
  if (existingDocError) return { status: "error", message: "Could not check the existing document. Try again." };
  if (existingDoc?.reviewed_at && !existingDoc.rejection_reason) {
    return { status: "error", message: "Approved documents are locked. Contact support if one needs correction." };
  }
  if (existingDoc && !existingDoc.rejection_reason && !existingDoc.review_note) {
    return { status: "error", message: "This document is already waiting for review." };
  }

  const fileExt = file.name.split(".").pop() || "jpg";
  const filePath = `${userId}/${documentType}-${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage.from("driver-documents").upload(filePath, file, { contentType: file.type, upsert: false });
  if (uploadError) return { status: "error", message: "Could not upload file. Try again." };

  const documentData = {
    file_path: filePath,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
    uploaded_at: new Date().toISOString(),
    reviewed_at: null,
    reviewed_by: null,
    rejection_reason: null,
    review_note: null,
  };
  const saveResult = existingDoc
    ? await supabase.from("driver_documents").update(documentData).eq("id", existingDoc.id)
    : await supabase.from("driver_documents").insert({
        ...documentData,
        user_id: userId,
        document_type: documentType,
      });
  const dbError = saveResult.error;
  if (dbError) {
    const { error: cleanupError } = await supabase.storage.from("driver-documents").remove([filePath]);
    if (cleanupError) return { status: "error", message: "Could not save the document or clean up its uploaded file. Contact support." };
    return { status: "error", message: "Could not save document. Try again." };
  }
  if (existingDoc?.file_path) {
    const { error: removeError } = await supabase.storage.from("driver-documents").remove([existingDoc.file_path]);
    if (removeError) return { status: "error", message: "The replacement is under review, but the previous file could not be removed. Contact support." };
  }

  return { status: "success", message: `${getDocumentLabel(documentType)} uploaded.`, uploaded: { [documentType]: { path: filePath, name: file.name } } };
}

export async function deleteDocument(documentType: DocumentType): Promise<DocumentState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in first." };
  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only drivers can manage documents." };

  const { data: doc } = await supabase.from("driver_documents").select("file_path, reviewed_at").eq("user_id", userId).eq("document_type", documentType).maybeSingle();
  if (!doc) return { status: "error", message: "Document not found." };
  if (doc.reviewed_at) return { status: "error", message: "Cannot delete a reviewed document." };

  await supabase.storage.from("driver-documents").remove([doc.file_path]);
  await supabase.from("driver_documents").delete().eq("user_id", userId).eq("document_type", documentType);
  return { status: "success", message: `${getDocumentLabel(documentType)} removed.` };
}

export async function uploadVehicleComplianceDocument(
  vehicleId: string,
  _prev: VehicleComplianceState,
  formData: FormData,
): Promise<VehicleComplianceState> {
  const documentType = formData.get("documentType");
  const checklistItem = formData.get("checklistItem");
  const file = formData.get("file");
  const documentDate = String(formData.get("documentDate") || "");
  const expiresOn = String(formData.get("expiresOn") || "");
  const registrationDocumentType = formData.get("registrationDocumentType");

  if (
    typeof documentType !== "string"
    || !["vehicle_registration", "licence_disc", "insurance", "roadworthy_certificate"].includes(documentType)
  ) {
    return { status: "error", message: "Invalid vehicle document type." };
  }
  const normalizedType = documentType as VehicleDocumentType;
  if (
    normalizedType === "vehicle_registration"
    && registrationDocumentType !== "green_book"
    && registrationDocumentType !== "smart_card"
  ) {
    return { status: "error", errors: { registrationType: "Choose Green Book or Smart Card." } };
  }
  if (
    normalizedType !== "vehicle_registration"
    && registrationDocumentType !== null
    && registrationDocumentType !== ""
  ) {
    return { status: "error", message: "Registration document type is only used for vehicle registration." };
  }
  const isChecklistPhoto = normalizedType === "roadworthy_certificate" && typeof checklistItem === "string";
  if (
    isChecklistPhoto
      ? !["tyres", "brakes", "lights", "seatbelts"].includes(checklistItem as string)
      : checklistItem !== null && checklistItem !== ""
  ) {
    return { status: "error", message: "Choose a valid checklist item." };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", errors: { file: "Choose a file to upload." } };
  }
  const validationError = validateFile(file, "drivers_licence");
  if (validationError) return { status: "error", errors: { file: validationError } };

  const today = new Date().toISOString().slice(0, 10);
  if (normalizedType === "licence_disc" || normalizedType === "insurance") {
    if (!expiresOn || expiresOn < today) {
      return { status: "error", errors: { expiresOn: "Enter an expiry date today or later." } };
    }
  }
  const earliestAllowed = new Date();
  earliestAllowed.setUTCMonth(earliestAllowed.getUTCMonth() - 12);
  const earliestAllowedDate = earliestAllowed.toISOString().slice(0, 10);
  if (normalizedType === "roadworthy_certificate" && !isChecklistPhoto) {
    if (!documentDate || documentDate > today || documentDate < earliestAllowedDate) {
      return { status: "error", errors: { documentDate: "Certificate must be dated within the last 12 months." } };
    }
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { status: "error", message: "Sign in to upload vehicle documents." };

  const { role, error: roleError } = await getProfileRole(supabase, userId);
  if (roleError) return { status: "error", message: "Could not verify your account type. Try again." };
  if (role !== "driver") return { status: "error", message: "Only drivers can upload vehicle documents." };

  const { data: vehicle, error: vehicleError } = await supabase
    .from("vehicles")
    .select("id")
    .eq("id", vehicleId)
    .eq("driver_id", userId)
    .maybeSingle();
  if (vehicleError) return { status: "error", message: "Could not verify vehicle ownership." };
  if (!vehicle) return { status: "error", message: "Vehicle not found." };

  let existingQuery = supabase
    .from("driver_documents")
    .select("id, file_path, reviewed_at, rejection_reason, review_note, expires_on, document_date, checked_at")
    .eq("user_id", userId)
    .eq("vehicle_id", vehicleId)
    .eq("document_type", normalizedType);
  existingQuery = isChecklistPhoto
    ? existingQuery.eq("checklist_item", checklistItem as string)
    : existingQuery.is("checklist_item", null);
  const { data: existing, error: existingError } = await existingQuery.maybeSingle();
  if (existingError) return { status: "error", message: "Could not check the existing vehicle document." };

  if (existing) {
    const isRejected = Boolean(existing.rejection_reason || existing.review_note);
    const isExpired = (existing.expires_on && existing.expires_on < today)
      || (existing.document_date && existing.document_date < earliestAllowedDate)
      || (existing.checked_at && Date.now() - new Date(existing.checked_at).getTime() > 30 * 24 * 60 * 60 * 1000);
    if (!isRejected && !isExpired) {
      return {
        status: "error",
        message: existing.reviewed_at
          ? "This vehicle document is current and approved."
          : "This vehicle document is already waiting for administrator review.",
      };
    }
  }

  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };
  const path = `${userId}/${vehicleId}/${normalizedType}-${checklistItem || "document"}-${Date.now()}.${extensionByType[file.type]}`;
  const { error: uploadError } = await supabase.storage
    .from("driver-documents")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) return { status: "error", message: "Could not upload this vehicle document." };

  const documentData = {
    file_path: path,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
    uploaded_at: new Date().toISOString(),
    reviewed_at: null,
    reviewed_by: null,
    rejection_reason: null,
    review_note: null,
    registration_document_type: normalizedType === "vehicle_registration"
      ? registrationDocumentType
      : null,
    document_date: normalizedType === "roadworthy_certificate" && !isChecklistPhoto ? documentDate : null,
    expires_on: normalizedType === "licence_disc" || normalizedType === "insurance" ? expiresOn : null,
    checklist_item: isChecklistPhoto ? checklistItem : null,
    checked_at: isChecklistPhoto ? new Date().toISOString() : null,
  };

  const saveResult = existing
    ? await supabase.from("driver_documents")    .update(documentData).eq("id", existing.id)
    : await supabase.from("driver_documents").insert({
        ...documentData,
        user_id: userId,
        vehicle_id: vehicleId,
        document_type: normalizedType,
      });
  if (saveResult.error) {
    const { error: cleanupError } = await supabase.storage.from("driver-documents").remove([path]);
    if (cleanupError) {
      return { status: "error", message: "Could not save the document or clean up its uploaded file. Contact support." };
    }
    return { status: "error", message: "Could not save this vehicle document." };
  }

  if (existing) {
    const { error: removeError } = await supabase.storage.from("driver-documents").remove([existing.file_path]);
    if (removeError) {
      return { status: "error", message: "Document uploaded for review, but its previous file could not be removed. Contact support." };
    }
  }

  revalidatePath("/account/driver");
  revalidatePath("/account/driver/rides/publish");
  return { status: "success", message: "Vehicle document uploaded for administrator review." };
}

function getDocumentLabel(type: DocumentType): string {
  switch (type) { case "id_document": return "ID or Passport"; case "drivers_licence": return "Driver's Licence"; case "profile_photo": return "Profile Photo"; }
}
