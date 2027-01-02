"use server";
import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getAppAdminStatus } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

export type AdminActionState = {
  status?: "error" | "success";
  message?: string;
};

export type ReviewDecision = "approve" | "reject" | "request_replacement";
export type IncidentStatus = "open" | "reviewing" | "resolved";
export type DocumentReviewEvent = {
  decision: ReviewDecision;
  note: string | null;
  reviewed_by: string;
  created_at: string;
};

export type VerificationDocument = {
  id: string;
  document_type: string;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  review_note: string | null;
  registration_document_type: string | null;
  review_history: DocumentReviewEvent[];
  signed_url: string;
};

export type DriverVerificationRecord = {
  id: string;
  full_name: string | null;
  driver_status: string | null;
  documents: VerificationDocument[];
};

export type VehicleComplianceReview = {
  id: string;
  driver_name: string | null;
  vehicle_name: string;
  registration_number: string;
  document_type: string;
  file_name: string;
  uploaded_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  review_note: string | null;
  registration_document_type: string | null;
  review_history: DocumentReviewEvent[];
  document_date: string | null;
  expires_on: string | null;
  checklist_item: string | null;
  checked_at: string | null;
  signed_url: string;
};

export type AdminIncidentRecord = {
  id: string;
  reporter_id: string;
  reporter_name: string | null;
  ride_id: string | null;
  booking_id: string | null;
  category: string;
  description: string;
  status: string;
  created_at: string;
};

export type AdminDashboardStats = {
  totalUsers: number;
  pendingDrivers: number;
  openIncidents: number;
  unreadNotifications: number;
  activeEmergencyShares: number;
};

export type AnnouncementRecord = {
  id: string;
  title: string;
  body: string;
  audience: "all" | "rider" | "driver";
  created_at: string;
};

export type AnnouncementState = {
  status?: "error" | "success";
  message?: string;
};

export type UserRecord = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  driver_status: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  warning_count: number;
  last_warning_at: string | null;
  warning_history: Array<{ message: string; created_at: string }>;
};

export type EmergencyLocationRecord = {
  id: string;
  user_id: string;
  full_name: string | null;
  latitude: number | null;
  longitude: number | null;
  location_updated_at: string;
  started_at: string;
};

async function getAdminClient() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) throw new Error("Sign in with an administrator account.");

  const { isAdmin, error } = await getAppAdminStatus(supabase);
  if (error) throw new Error("Could not verify administrator access.");
  if (!isAdmin) throw new Error("Administrator access is required.");
  return { supabase, userId };
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const { supabase, userId } = await getAdminClient();
  const [users, drivers, incidents, notifications, emergencyShares] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "driver")
      .eq("driver_status", "pending"),
    supabase
      .from("incident_reports")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "reviewing"]),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
    supabase
      .from("emergency_location_shares")
      .select("id", { count: "exact", head: true })
      .is("ended_at", null),
  ]);

  if (users.error) throw new Error("Could not load the user total.");
  if (drivers.error) throw new Error("Could not load the pending driver total.");
  if (incidents.error) throw new Error("Could not load the open incident total.");
  if (notifications.error) throw new Error("Could not load the unread notification total.");
  if (emergencyShares.error) throw new Error("Could not load active emergency location shares.");

  return {
    totalUsers: users.count ?? 0,
    pendingDrivers: drivers.count ?? 0,
    openIncidents: incidents.count ?? 0,
    unreadNotifications: notifications.count ?? 0,
    activeEmergencyShares: emergencyShares.count ?? 0,
  };
}

export async function getDriverVerificationQueue(): Promise<DriverVerificationRecord[]> {
  const { supabase } = await getAdminClient();
  const { data: drivers, error: driversError } = await supabase
    .from("profiles")
    .select("id, full_name, driver_status")
    .eq("role", "driver")
    .in("driver_status", ["pending", "rejected"])
    .order("updated_at", { ascending: true });

  if (driversError) throw new Error("Could not load drivers awaiting verification.");
  if (!drivers?.length) return [];

  const { data: documents, error: documentsError } = await supabase
    .from("driver_documents")
    .select("id, user_id, document_type, file_path, file_name, uploaded_at, reviewed_at, rejection_reason, review_note")
    .in("user_id", drivers.map((driver) => driver.id))
    .order("uploaded_at", { ascending: true });

  if (documentsError) throw new Error("Could not load driver documents.");

  const reviewableDocuments = (documents ?? []).filter((document) => !document.reviewed_at || document.rejection_reason);
  const reviewHistory = await getDocumentReviewHistory(
    supabase,
    reviewableDocuments.map((document) => document.id),
  );
  const verifiedDocuments = await Promise.all(
    reviewableDocuments.map(async (document) => {
      const { data, error } = await supabase.storage
        .from("driver-documents")
        .createSignedUrl(document.file_path, 300);
      if (error || !data?.signedUrl) throw new Error("Could not create a secure document preview.");
      return {
        ...document,
        signed_url: data.signedUrl,
      };
    })
  );

  const documentsByDriver = new Map<string, VerificationDocument[]>();
  for (const document of verifiedDocuments) {
    const list = documentsByDriver.get(document.user_id) ?? [];
    list.push({
      id: document.id,
      document_type: document.document_type,
      file_name: document.file_name,
      uploaded_at: document.uploaded_at,
      reviewed_at: document.reviewed_at,
      rejection_reason: document.rejection_reason,
      review_note: document.review_note,
      registration_document_type: null,
      review_history: reviewHistory.get(document.id) ?? [],
      signed_url: document.signed_url,
    });
    documentsByDriver.set(document.user_id, list);
  }

  return drivers.map((driver) => ({
    ...driver,
    documents: documentsByDriver.get(driver.id) ?? [],
  })).filter((driver) => driver.documents.length > 0);
}

async function getDocumentReviewHistory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  documentIds: string[],
): Promise<Map<string, DocumentReviewEvent[]>> {
  if (documentIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from("driver_document_review_events")
    .select("document_id, decision, note, reviewed_by, created_at")
    .in("document_id", documentIds)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load document review history.");

  const history = new Map<string, DocumentReviewEvent[]>();
  for (const event of data ?? []) {
    const entries = history.get(event.document_id) ?? [];
    entries.push({
      decision: event.decision as ReviewDecision,
      note: event.note,
      reviewed_by: event.reviewed_by,
      created_at: event.created_at,
    });
    history.set(event.document_id, entries);
  }
  return history;
}

export async function reviewDriverDocument(
  documentId: string,
  decision: ReviewDecision,
  rejectionReason = ""
): Promise<AdminActionState> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(documentId)) {
    return { status: "error", message: "Invalid document." };
  }
  if (decision !== "approve" && decision !== "reject" && decision !== "request_replacement") {
    return { status: "error", message: "Choose an approval decision." };
  }
  const reason = rejectionReason.trim();
  if (decision !== "approve" && !reason) {
    return { status: "error", message: "Add clear feedback before rejecting or requesting a replacement." };
  }
  if (reason.length > 500) return { status: "error", message: "Use 500 characters or fewer for the reason." };

  const { supabase } = await getAdminClient();
  const { error } = await supabase.rpc("review_driver_document", {
    target_document_id: documentId,
    decision,
    rejection_reason: decision === "approve" ? null : reason,
  });
  if (error) return { status: "error", message: "Could not save this review. Refresh and try again." };

  revalidatePath("/admin/driver-verification");
  revalidatePath("/account/driver");
  const message = decision === "approve"
    ? "Document approved."
    : decision === "reject"
      ? "Document rejected with feedback."
      : "Replacement requested; the driver's application remains under review.";
  return { status: "success", message };
}

export async function getVehicleComplianceQueue(): Promise<VehicleComplianceReview[]> {
  const { supabase } = await getAdminClient();
  const { data: documents, error } = await supabase
    .from("driver_documents")
    .select("id, user_id, vehicle_id, document_type, file_path, file_name, uploaded_at, reviewed_at, rejection_reason, review_note, registration_document_type, document_date, expires_on, checklist_item, checked_at")
    .not("vehicle_id", "is", null)
    .order("uploaded_at", { ascending: true });

  if (error) throw new Error("Could not load vehicle compliance documents.");
  const pendingDocuments = (documents ?? []).filter(
    (document) => !document.reviewed_at || document.rejection_reason,
  );
  if (!pendingDocuments.length) return [];

  const reviewHistory = await getDocumentReviewHistory(
    supabase,
    pendingDocuments.map((document) => document.id),
  );
  const vehicleIds = [...new Set(pendingDocuments.map((document) => document.vehicle_id).filter(Boolean))];
  const driverIds = [...new Set(pendingDocuments.map((document) => document.user_id))];
  const [{ data: vehicles, error: vehiclesError }, { data: profiles, error: profilesError }] = await Promise.all([
    supabase
      .from("vehicles")
      .select("id, make, model, year, registration_number")
      .in("id", vehicleIds),
    supabase.from("profiles").select("id, full_name").in("id", driverIds),
  ]);
  if (vehiclesError) throw new Error("Could not load vehicle details for compliance review.");
  if (profilesError) throw new Error("Could not load driver names for compliance review.");
  const vehicleById = new Map((vehicles ?? []).map((vehicle) => [vehicle.id, vehicle]));
  const driverById = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));

  return Promise.all(pendingDocuments.map(async (document) => {
    const vehicle = vehicleById.get(document.vehicle_id);
    if (!vehicle) throw new Error("Could not find a vehicle associated with a compliance document.");
    const { data: signedFile, error: signedFileError } = await supabase.storage
      .from("driver-documents")
      .createSignedUrl(document.file_path, 300);
    if (signedFileError || !signedFile?.signedUrl) {
      throw new Error("Could not create a secure vehicle-document preview.");
    }

    return {
      id: document.id,
      driver_name: driverById.get(document.user_id) ?? null,
      vehicle_name: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
      registration_number: vehicle.registration_number,
      document_type: document.document_type,
      file_name: document.file_name,
      uploaded_at: document.uploaded_at,
      reviewed_at: document.reviewed_at,
      rejection_reason: document.rejection_reason,
      review_note: document.review_note,
      registration_document_type: document.registration_document_type,
      review_history: reviewHistory.get(document.id) ?? [],
      document_date: document.document_date,
      expires_on: document.expires_on,
      checklist_item: document.checklist_item,
      checked_at: document.checked_at,
      signed_url: signedFile.signedUrl,
    };
  }));
}

export async function reviewVehicleComplianceDocument(
  documentId: string,
  decision: ReviewDecision,
  rejectionReason = "",
): Promise<AdminActionState> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(documentId)) {
    return { status: "error", message: "Invalid vehicle document." };
  }
  if (decision !== "approve" && decision !== "reject" && decision !== "request_replacement") {
    return { status: "error", message: "Choose an approval decision." };
  }
  const reason = rejectionReason.trim();
  if (decision !== "approve" && !reason) {
    return { status: "error", message: "Add clear feedback before rejecting or requesting a replacement." };
  }
  if (reason.length > 500) return { status: "error", message: "Use 500 characters or fewer for the reason." };

  const { supabase } = await getAdminClient();
  const { error } = await supabase.rpc("review_vehicle_compliance_document", {
    target_document_id: documentId,
    decision,
    rejection_reason: decision === "approve" ? null : reason,
  });
  if (error) return { status: "error", message: "Could not save this vehicle-document review." };

  revalidatePath("/admin/driver-verification");
  revalidatePath("/account/driver");
  const message = decision === "approve"
    ? "Vehicle document approved."
    : decision === "reject"
      ? "Vehicle document rejected with feedback."
      : "Replacement requested; the driver's application remains under review.";
  return { status: "success", message };
}

export async function getAdminIncidentReports(): Promise<AdminIncidentRecord[]> {
  const { supabase } = await getAdminClient();
  const { data: incidents, error } = await supabase
    .from("incident_reports")
    .select("id, reporter_id, ride_id, booking_id, category, description, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new Error("Could not load safety reports.");
  if (!incidents?.length) return [];

  const reporterIds = [...new Set(incidents.map((incident) => incident.reporter_id))];
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", reporterIds);

  if (profilesError) throw new Error("Could not load report submitter names.");
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  return incidents.map((incident) => ({
    ...incident,
    reporter_name: names.get(incident.reporter_id) ?? null,
  }));
}

export async function updateIncidentStatus(
  incidentId: string,
  status: IncidentStatus
): Promise<AdminActionState> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(incidentId)) {
    return { status: "error", message: "Invalid report." };
  }
  if (!["open", "reviewing", "resolved"].includes(status)) {
    return { status: "error", message: "Choose a valid report status." };
  }

  const { supabase, userId } = await getAdminClient();
  const { error } = await supabase
    .from("incident_reports")
    .update({
      status,
      reviewed_at: status === "resolved" ? new Date().toISOString() : null,
      reviewed_by: status === "resolved" ? userId : null,
    })
    .eq("id", incidentId);

  if (error) return { status: "error", message: "Could not update this report." };
  revalidatePath("/admin/incidents");
  revalidatePath("/account/notifications");
  return { status: "success", message: "Report status updated." };
}

export async function getAllUsers(): Promise<UserRecord[]> {
  const { supabase } = await getAdminClient();

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, role, driver_status, created_at")
    .order("created_at", { ascending: false });

  if (profilesError) throw new Error("Could not load user profiles.");
  const driverIds = (profiles ?? []).filter((profile) => profile.role === "driver").map((profile) => profile.id);
  const warningsByDriver = new Map<string, {
    count: number;
    latest: string | null;
    history: Array<{ message: string; created_at: string }>;
  }>();
  if (driverIds.length > 0) {
    const { data: warnings, error: warningsError } = await supabase
      .from("driver_warnings")
      .select("driver_id, message, created_at")
      .in("driver_id", driverIds)
      .order("created_at", { ascending: false });
    if (warningsError) throw new Error("Could not load driver warning history.");
    for (const warning of warnings ?? []) {
      const current = warningsByDriver.get(warning.driver_id) ?? {
        count: 0,
        latest: null,
        history: [],
      };
      current.count += 1;
      current.latest ??= warning.created_at;
      if (current.history.length < 5) {
        current.history.push({ message: warning.message, created_at: warning.created_at });
      }
      warningsByDriver.set(warning.driver_id, current);
    }
  }

  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!projectUrl || !serviceRoleKey) {
    return (profiles ?? []).map((profile) => ({
      id: profile.id,
      email: "",
      full_name: profile.full_name,
      role: profile.role,
      driver_status: profile.driver_status,
      created_at: profile.created_at,
      last_sign_in_at: null,
      warning_count: warningsByDriver.get(profile.id)?.count ?? 0,
      last_warning_at: warningsByDriver.get(profile.id)?.latest ?? null,
      warning_history: warningsByDriver.get(profile.id)?.history ?? [],
    }));
  }

  const adminClient = createSupabaseClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: authUsers, error: authError } = await adminClient.auth.admin.listUsers();

  if (authError) throw new Error("Could not load user authentication data.");

  const emailById = new Map((authUsers.users ?? []).map((u) => [u.id, u.email ?? ""]));
  const lastSignInById = new Map((authUsers.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));

  return (profiles ?? []).map((profile) => ({
    id: profile.id,
    email: emailById.get(profile.id) ?? "",
    full_name: profile.full_name,
    role: profile.role,
    driver_status: profile.driver_status,
    created_at: profile.created_at,
    last_sign_in_at: lastSignInById.get(profile.id) ?? null,
    warning_count: warningsByDriver.get(profile.id)?.count ?? 0,
    last_warning_at: warningsByDriver.get(profile.id)?.latest ?? null,
    warning_history: warningsByDriver.get(profile.id)?.history ?? [],
  }));
}

export async function sendDriverWarning(
  driverId: string,
  message: string,
): Promise<AdminActionState> {
  if (!isUuid(driverId)) return { status: "error", message: "Invalid driver account." };
  const warningMessage = message.trim();
  if (!warningMessage || warningMessage.length > 1000) {
    return { status: "error", message: "Enter a warning of 1 to 1,000 characters." };
  }

  const { supabase } = await getAdminClient();
  const { error } = await supabase.rpc("admin_send_driver_warning", {
    target_driver_id: driverId,
    warning_message: warningMessage,
  });
  if (error) {
    console.error(`[admin.sendDriverWarning] Supabase request failed code=${error.code ?? "unknown"}`);
    return {
      status: "error",
      message: error.code === "PGRST202" || error.code === "42883"
        ? "Driver warnings are not enabled in the database yet. Apply migration 0041_emergency_safety_driver_moderation.sql."
        : "Could not send this warning. Please try again.",
    };
  }

  revalidatePath("/admin/users");
  revalidatePath("/account/notifications");
  return { status: "success", message: "Warning sent to the driver." };
}

export async function setDriverSuspension(
  driverId: string,
  shouldSuspend: boolean,
): Promise<AdminActionState> {
  if (!isUuid(driverId)) return { status: "error", message: "Invalid driver account." };

  const { supabase } = await getAdminClient();
  const { data, error } = await supabase.rpc("admin_set_driver_suspension", {
    target_driver_id: driverId,
    should_suspend: shouldSuspend,
  });
  if (error) {
    console.error(`[admin.setDriverSuspension] Supabase request failed code=${error.code ?? "unknown"}`);
    return {
      status: "error",
      message: error.code === "PGRST202" || error.code === "42883"
        ? "Driver suspension is not enabled in the database yet. Apply migration 0041_emergency_safety_driver_moderation.sql."
        : "Could not update this driver's status. Please try again.",
    };
  }

  if (data === "not_driver") return { status: "error", message: "This account is not a driver." };
  if (data === "not_approved") return { status: "error", message: "Only an approved driver can be suspended." };
  if (data === "not_suspended") return { status: "error", message: "This driver is not currently suspended." };
  if (data !== (shouldSuspend ? "suspended" : "approved")) {
    return { status: "error", message: "The driver status did not change. Refresh and try again." };
  }

  revalidatePath("/admin/users");
  revalidatePath("/account/notifications");
  revalidatePath("/account/driver");
  return {
    status: "success",
    message: shouldSuspend
      ? "Driver suspended. Existing rides and trip records were preserved."
      : "Driver reinstated. Verification and vehicle compliance checks still apply.",
  };
}

export async function getAdminEmergencyLocations(): Promise<EmergencyLocationRecord[]> {
  const { supabase } = await getAdminClient();
  const { data: shares, error: sharesError } = await supabase
    .from("emergency_location_shares")
    .select("id, user_id, latitude, longitude, location_updated_at, started_at")
    .is("ended_at", null)
    .order("location_updated_at", { ascending: false });
  if (sharesError) throw new Error("Could not load active emergency locations.");
  if (!shares?.length) return [];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", shares.map((share) => share.user_id));
  if (profilesError) throw new Error("Could not load emergency location account names.");

  const nameById = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  return shares.map((share) => ({
    ...share,
    full_name: nameById.get(share.user_id) ?? null,
  }));
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function updateUserRole(
  userId: string,
  newRole: "rider" | "driver" | "admin"
): Promise<AdminActionState> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return { status: "error", message: "Invalid user." };
  }
  if (!["rider", "driver", "admin"].includes(newRole)) {
    return { status: "error", message: "Choose a valid role." };
  }

  const { supabase, userId: adminId } = await getAdminClient();

  // Prevent self-demotion
  if (userId === adminId && newRole !== "admin") {
    return { status: "error", message: "You cannot remove your own admin role." };
  }

  const { error } = await supabase.rpc("admin_set_user_role", {
    target_user_id: userId,
    new_role: newRole,
  });

  if (error) {
    console.error(`[admin.updateUserRole] Supabase request failed code=${error.code ?? "unknown"}`);
    const message = error.code === "PGRST202" || error.code === "42883"
      ? "Role changes are not enabled in the database yet. Ask the administrator to apply migration 0039_admin_user_management.sql."
      : error.code === "42501"
        ? "Your account does not have permission to change user roles."
        : "Could not update the user role. Please try again.";
    return { status: "error", message };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/account");
  return { status: "success", message: `User role updated to ${newRole}.` };
}

export async function sendAnnouncement(
  _prev: AnnouncementState,
  formData: FormData,
): Promise<AnnouncementState> {
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const audienceValue = String(formData.get("audience") ?? "all");
  const audience = audienceValue === "rider" || audienceValue === "driver" ? audienceValue : "all";

  if (!title || title.length > 100) {
    return { status: "error", message: "Enter an announcement title of 1 to 100 characters." };
  }
  if (!body || body.length > 500) {
    return { status: "error", message: "Enter an announcement message of 1 to 500 characters." };
  }

  const { supabase } = await getAdminClient();
  const { error } = await supabase.rpc("send_admin_announcement", {
    announcement_title: title,
    announcement_body: body,
    announcement_audience: audience,
  });
  if (error) {
    console.error("[admin.sendAnnouncement]", error);
    return { status: "error", message: "Could not publish the announcement. Please try again." };
  }

  revalidatePath("/admin/announcements");
  revalidatePath("/account/notifications");
  revalidatePath("/admin");
  return { status: "success", message: "Announcement published successfully." };
}

export async function getAnnouncements(): Promise<AnnouncementRecord[]> {
  const { supabase } = await getAdminClient();
  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, body, audience, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load announcements.");
  return (data ?? []) as AnnouncementRecord[];
}
