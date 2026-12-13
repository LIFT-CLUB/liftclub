"use server";

import { createClient } from "@/lib/supabase/server";

export type DocumentType = "id_document" | "drivers_licence" | "profile_photo";

export type DocumentState = {
  status?: "error" | "success";
  message?: string;
  errors?: Partial<Record<DocumentType, string>>;
  uploaded?: Partial<Record<DocumentType, { path: string; name: string }>>;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function validateFile(file: File): string | null {
  if (file.size === 0) return "Please select a file.";
  if (file.size > MAX_FILE_SIZE) return "File must be smaller than 5MB.";
  if (!ALLOWED_TYPES.includes(file.type)) return "Only JPEG, PNG, WebP and PDF files allowed.";
  return null;
}

export async function uploadDocument(_prev: DocumentState, formData: FormData): Promise<DocumentState> {
  const documentType = formData.get("documentType") as DocumentType | null;
  const file = formData.get("file") as File | null;

  if (!documentType || !["id_document", "drivers_licence", "profile_photo"].includes(documentType)) {
    return { status: "error", message: "Invalid document type." };
  }

  if (!file || file.size === 0) {
    return { status: "error", errors: { [documentType]: "Choose a file to upload." } };
  }

  const validationError = validateFile(file);
  if (validationError) {
    return { status: "error", errors: { [documentType]: validationError } };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in to upload documents." };
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();

  if (profile?.role !== "driver") {
    return { status: "error", message: "Only drivers can upload documents." };
  }

  const { data: existingDoc } = await supabase
    .from("driver_documents")
    .select("file_path, reviewed_at")
    .eq("user_id", userId)
    .eq("document_type", documentType)
    .maybeSingle();

  if (existingDoc?.reviewed_at) {
    return { status: "error", message: "This document was already reviewed. Contact support to update it." };
  }

  if (existingDoc?.file_path) {
    await supabase.storage.from("driver-documents").remove([existingDoc.file_path]);
    await supabase.from("driver_documents").delete().eq("user_id", userId).eq("document_type", documentType);
  }

  const fileExt = file.name.split(".").pop() || "jpg";
  const timestamp = Date.now();
  const filePath = `${userId}/${documentType}-${timestamp}.${fileExt}`;

  const { error: uploadError } = await supabase.storage.from("driver-documents").upload(filePath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (uploadError) {
    return { status: "error", message: "Could not upload file. Try again." };
  }

  const { error: dbError } = await supabase.from("driver_documents").insert({
    user_id: userId,
    document_type: documentType,
    file_path: filePath,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
  });

  if (dbError) {
    await supabase.storage.from("driver-documents").remove([filePath]);
    return { status: "error", message: "Could not save document. Try again." };
  }

  return {
    status: "success",
    message: `${getDocumentLabel(documentType)} uploaded.`,
    uploaded: { [documentType]: { path: filePath, name: file.name } },
  };
}

export async function deleteDocument(documentType: DocumentType): Promise<DocumentState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;

  if (!userId) {
    return { status: "error", message: "Sign in first." };
  }

  const { data: doc } = await supabase
    .from("driver_documents")
    .select("file_path, reviewed_at")
    .eq("user_id", userId)
    .eq("document_type", documentType)
    .maybeSingle();

  if (!doc) {
    return { status: "error", message: "Document not found." };
  }

  if (doc.reviewed_at) {
    return { status: "error", message: "Cannot delete a reviewed document." };
  }

  await supabase.storage.from("driver-documents").remove([doc.file_path]);
  await supabase.from("driver_documents").delete().eq("user_id", userId).eq("document_type", documentType);

  return { status: "success", message: `${getDocumentLabel(documentType)} removed.` };
}

function getDocumentLabel(type: DocumentType): string {
  switch (type) {
    case "id_document":
      return "ID or Passport";
    case "drivers_licence":
      return "Driver's Licence";
    case "profile_photo":
      return "Profile Photo";
  }
}
