"use client";

import { useActionState } from "react";
import { saveDriverInfo, type DriverInfoState } from "@/lib/driver/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { UserIcon } from "@/app/_components/icons";

type DriverInfo = {
  bio: string | null;
  experience_years: number;
  languages: string[];
  smoking_allowed: boolean;
  pets_allowed: boolean;
  music_allowed: boolean;
} | null;

type Props = {
  driverInfo: DriverInfo;
};

const LANGUAGES = ["English", "Afrikaans", "Zulu", "Xhosa", "Sotho", "Tswana", "Venda", "Tsonga", "Swati", "Ndebele", "Pedi"];

export function DriverInfoSection({ driverInfo }: Props) {
  const [state, action, isPending] = useActionState(saveDriverInfo, {});

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">About You</h2>
        <p className="mt-1 text-sm text-slate-600">Tell passengers a bit about yourself.</p>
      </div>

      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      <form action={action} className="space-y-5">
        <div>
          <label htmlFor="bio" className="block text-sm font-medium text-slate-700">A bit about yourself</label>
          <textarea id="bio" name="bio" rows={3} defaultValue={driverInfo?.bio || ""} maxLength={500} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="I've been driving for 10 years and enjoy chatting about sports..." />
        </div>

        <div>
          <label htmlFor="experienceYears" className="block text-sm font-medium text-slate-700">Years of Driving Experience</label>
          <input type="number" id="experienceYears" name="experienceYears" defaultValue={driverInfo?.experience_years || 0} min="0" max="50" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">Languages You Speak</label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => (
              <label key={lang} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
                <input type="checkbox" name="languages" value={lang} defaultChecked={driverInfo?.languages?.includes(lang)} className="rounded border-slate-300 text-brand-600" />
                {lang}
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">Ride Preferences</label>
          <div className="space-y-2">
            <label className="flex items-center gap-3">
              <input type="checkbox" name="smokingAllowed" defaultChecked={driverInfo?.smoking_allowed} className="rounded border-slate-300 text-brand-600" />
              <span className="text-sm text-slate-700">Smoking allowed in my car</span>
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" name="petsAllowed" defaultChecked={driverInfo?.pets_allowed} className="rounded border-slate-300 text-brand-600" />
              <span className="text-sm text-slate-700">Pets allowed in my car</span>
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" name="musicAllowed" defaultChecked={driverInfo?.music_allowed ?? true} className="rounded border-slate-300 text-brand-600" />
              <span className="text-sm text-slate-700">Passengers can play their own music</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={isPending} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
            <UserIcon className="size-4" />
            Save Info
          </button>
        </div>
      </form>
    </div>
  );
}
