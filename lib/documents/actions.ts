"use server";

import { createClient } from "@/lib/supabase/server";
import { getProfileRole } from "@/lib/auth/access";

export type DocumentType = "id_document" | "drivers_licence" | "profile_photo";
export type DocumentState = { status?: "error" | "success"; message?: string; errors?: Partial<Record<DocumentType, string>>; uploaded?: Partial<Record<DocumentType, { path: string; name: string }>> };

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
    .select("file_path, reviewed_at, rejection_reason")
    .eq("user_id", userId)
    .eq("document_type", documentType)
    .maybeSingle();
  if (existingDocError) return { status: "error", message: "Could not check the existing document. Try again." };
  if (existingDoc?.reviewed_at && !existingDoc.rejection_reason) {
    return { status: "error", message: "Approved documents are locked. Contact support if one needs correction." };
  }

  if (existingDoc?.file_path) {
    const { error: removeError } = await supabase.storage.from("driver-documents").remove([existingDoc.file_path]);
    if (removeError) return { status: "error", message: "Could not replace the rejected document. Try again." };
    const { error: deleteError } = await supabase.from("driver_documents").delete().eq("user_id", userId).eq("document_type", documentType);
    if (deleteError) return { status: "error", message: "Could not replace the rejected document. Try again." };
  }

  const fileExt = file.name.split(".").pop() || "jpg";
  const filePath = `${userId}/${documentType}-${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage.from("driver-documents").upload(filePath, file, { contentType: file.type, upsert: false });
  if (uploadError) return { status: "error", message: "Could not upload file. Try again." };

  const { error: dbError } = await supabase.from("driver_documents").insert({ user_id: userId, document_type: documentType, file_path: filePath, file_name: file.name, file_size: file.size, mime_type: file.type });
  if (dbError) {
    const { error: cleanupError } = await supabase.storage.from("driver-documents").remove([filePath]);
    if (cleanupError) return { status: "error", message: "Could not save the document or clean up its uploaded file. Contact support." };
    return { status: "error", message: "Could not save document. Try again." };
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

function getDocumentLabel(type: DocumentType): string {
  switch (type) { case "id_document": return "ID or Passport"; case "drivers_licence": return "Driver's Licence"; case "profile_photo": return "Profile Photo"; }
}
