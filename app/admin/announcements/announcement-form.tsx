"use client";

import { useActionState, useState } from "react";
import { sendAnnouncement, type AnnouncementState } from "@/lib/admin/actions";
import { Alert, Field, SubmitButton } from "@/app/(auth)/_components/form-ui";

export function AnnouncementForm() {
  const [state, action] = useActionState<AnnouncementState, FormData>(sendAnnouncement, {});
  const [body, setBody] = useState("");

  return (
    <form action={action} noValidate className="space-y-5">
      {state.message && (
        <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>
      )}
      <Field
        name="title"
        label="Announcement title"
        required
        maxLength={100}
        placeholder="Platform update"
      />
      <div>
        <label htmlFor="announcement-body" className="text-sm font-medium text-slate-700">
          Message
        </label>
        <textarea
          id="announcement-body"
          name="body"
          required
          maxLength={500}
          rows={5}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Share important news with LiftClub users..."
          className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
        />
        <p className="mt-1.5 text-right text-xs text-slate-500">{body.length}/500</p>
      </div>
      <div>
        <label htmlFor="announcement-audience" className="text-sm font-medium text-slate-700">
          Send to
        </label>
        <select
          id="announcement-audience"
          name="audience"
          defaultValue="all"
          className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
        >
          <option value="all">Everyone</option>
          <option value="rider">Riders only</option>
          <option value="driver">Drivers only</option>
        </select>
      </div>
      <SubmitButton pendingLabel="Publishing…">Publish announcement</SubmitButton>
    </form>
  );
}
