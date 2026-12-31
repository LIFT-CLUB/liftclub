"use client";

import { useState } from "react";
import { updateUserRole, type UserRecord, type AdminActionState } from "@/lib/admin/actions";

type Props = {
  users: UserRecord[];
  currentAdminId: string;
};

export function UsersList({ users, currentAdminId }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [userStates, setUserStates] = useState<Map<string, { loading?: boolean; message?: string; error?: boolean }>>(new Map());

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  async function handleRoleChange(userId: string, newRole: "rider" | "driver" | "admin") {
    setUserStates((prev) => {
      const next = new Map(prev);
      next.set(userId, { loading: true });
      return next;
    });

    const result: AdminActionState = await updateUserRole(userId, newRole);

    setUserStates((prev) => {
      const next = new Map(prev);
      next.set(userId, {
        loading: false,
        message: result.message,
        error: result.status === "error"
      });
      return next;
    });

    if (result.status === "success") {
      setTimeout(() => {
        setUserStates((prev) => {
          const next = new Map(prev);
          next.delete(userId);
          return next;
        });
      }, 3000);
    }
  }

  function formatDate(dateString: string | null) {
    if (!dateString) return "Never";
    return new Date(dateString).toLocaleDateString("en-ZA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function getRoleBadgeStyle(role: string) {
    switch (role) {
      case "admin":
        return "bg-purple-100 text-purple-800";
      case "driver":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  return (
    <div>
      {/* Search and Filter */}
      <div className="border-b border-slate-200 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <input
              type="search"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 pl-10 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            <svg
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="role-filter" className="text-sm font-medium text-slate-700">Filter:</label>
            <select
              id="role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="all">All roles</option>
              <option value="rider">Riders</option>
              <option value="driver">Drivers</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </div>

      {/* Users Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3 sm:px-6">User</th>
              <th className="px-4 py-3 sm:px-6 hidden sm:table-cell">Joined</th>
              <th className="px-4 py-3 sm:px-6 hidden md:table-cell">Last Sign In</th>
              <th className="px-4 py-3 sm:px-6">Role</th>
              <th className="px-4 py-3 sm:px-6">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500 sm:px-6">
                  No users found matching your criteria.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => {
                const state = userStates.get(user.id);
                return (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-4 py-4 sm:px-6">
                      <div>
                        <p className="font-medium text-slate-900">{user.full_name || "—"}</p>
                        <p className="text-slate-500">{user.email}</p>
                      </div>
                    </td>
                    <td className="px-4 py-4 sm:px-6 hidden sm:table-cell text-slate-600">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-4 py-4 sm:px-6 hidden md:table-cell text-slate-600">
                      {formatDate(user.last_sign_in_at)}
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getRoleBadgeStyle(user.role)}`}>
                        {user.role}
                      </span>
                      {user.role === "driver" && user.driver_status && (
                        <p className="mt-1 text-xs text-slate-500">{user.driver_status.replace("_", " ")}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <div className="flex flex-col gap-2">
                        <select
                          defaultValue={user.role}
                          disabled={state?.loading || user.id === currentAdminId}
                          onChange={(e) => handleRoleChange(user.id, e.target.value as "rider" | "driver" | "admin")}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                          aria-label={`Change role for ${user.full_name || user.email}`}
                        >
                          <option value="rider">Rider</option>
                          <option value="driver">Driver</option>
                          <option value="admin">Admin</option>
                        </select>
                        {user.id === currentAdminId && (
                          <p className="text-xs text-slate-400">Your account</p>
                        )}
                        {state?.message && (
                          <p className={`text-xs ${state.error ? "text-red-600" : "text-emerald-600"}`}>
                            {state.message}
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
