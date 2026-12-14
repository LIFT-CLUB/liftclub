"use client";

import { useActionState } from "react";
import { savePayout, type PayoutState } from "@/lib/driver/actions";
import { Alert } from "@/app/(auth)/_components/form-ui";
import { BanknoteIcon } from "@/app/_components/icons";

type Payout = {
  bank_name: string;
  account_holder: string;
  account_number: string;
  branch_code: string;
  account_type: string;
} | null;

type Props = {
  payout: Payout;
  isApproved: boolean;
};

export function PayoutSection({ payout }: Props) {
  const [state, action, isPending] = useActionState(savePayout, {});

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Payout Details</h2>
        <p className="mt-1 text-sm text-slate-600">Where should we send your earnings?</p>
      </div>

      {state.message && <Alert tone={state.status === "success" ? "success" : "error"}>{state.message}</Alert>}

      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bankName" className="block text-sm font-medium text-slate-700">Bank Name</label>
            <select id="bankName" name="bankName" defaultValue={payout?.bank_name || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
              <option value="">Select bank</option>
              <option value="ABSA">ABSA</option>
              <option value="African Bank">African Bank</option>
              <option value="Capitec">Capitec</option>
              <option value="Discovery Bank">Discovery Bank</option>
              <option value="FNB">FNB</option>
              <option value="Investec">Investec</option>
              <option value="Nedbank">Nedbank</option>
              <option value="Standard Bank">Standard Bank</option>
              <option value="TymeBank">TymeBank</option>
              <option value="Other">Other</option>
            </select>
            {state.errors?.bankName && <p className="mt-1 text-sm text-red-600">{state.errors.bankName}</p>}
          </div>

          <div>
            <label htmlFor="accountHolder" className="block text-sm font-medium text-slate-700">Account Holder Name</label>
            <input type="text" id="accountHolder" name="accountHolder" defaultValue={payout?.account_holder || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="John Smith" />
            {state.errors?.accountHolder && <p className="mt-1 text-sm text-red-600">{state.errors.accountHolder}</p>}
          </div>

          <div>
            <label htmlFor="accountNumber" className="block text-sm font-medium text-slate-700">Account Number</label>
            <input type="text" id="accountNumber" name="accountNumber" defaultValue={payout?.account_number || ""} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="1234567890" />
            {state.errors?.accountNumber && <p className="mt-1 text-sm text-red-600">{state.errors.accountNumber}</p>}
          </div>

          <div>
            <label htmlFor="branchCode" className="block text-sm font-medium text-slate-700">Branch Code</label>
            <input type="text" id="branchCode" name="branchCode" defaultValue={payout?.branch_code || ""} required maxLength={6} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="250655" />
            {state.errors?.branchCode && <p className="mt-1 text-sm text-red-600">{state.errors.branchCode}</p>}
          </div>

          <div>
            <label htmlFor="accountType" className="block text-sm font-medium text-slate-700">Account Type</label>
            <select id="accountType" name="accountType" defaultValue={payout?.account_type || "cheque"} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
              <option value="cheque">Cheque Account</option>
              <option value="savings">Savings Account</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end pt-2">
          <button type="submit" disabled={isPending} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
            <BanknoteIcon className="size-4" />
            {payout ? "Update" : "Save"} Details
          </button>
        </div>
      </form>
    </div>
  );
}
