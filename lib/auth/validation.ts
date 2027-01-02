export const ROLES = ["rider", "driver"] as const;
export type Role = (typeof ROLES)[number];

const ROLE_SET = new Set<string>(ROLES);

export const isRole = (value: unknown): value is Role => typeof value === "string" && ROLE_SET.has(value);

export const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "uppercase", label: "An uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lowercase", label: "A lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { id: "number", label: "A number", test: (p: string) => /\d/.test(p) },
  { id: "symbol", label: "A symbol", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
] as const;

export function passwordError(password: string): string | undefined {
  if (password.length > 72) return "Use 72 characters or fewer.";
  const failed = PASSWORD_RULES.find((rule) => !rule.test(password));
  return failed
    ? "Use at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol."
    : undefined;
}

export function normalisePhone(input: string): string | undefined {
  const digits = input.replace(/[\s()-]/g, "");
  const match = digits.match(/^(?:\+?27|0)([6-8]\d{8})$/);
  return match ? `+27${match[1]}` : undefined;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function safeNextPath(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.includes("\\")) return fallback;

  try {
    const url = new URL(value, "https://liftclub.invalid");
    if (url.origin !== "https://liftclub.invalid") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function dashboardPathForRole(role: Role): string {
  return role === "driver" ? "/account/driver" : "/account";
}

export function nextPathForRole(role: string, value: unknown): string {
  const next = safeNextPath(value);
  const isDriverPath = next === "/account/driver" || next.startsWith("/account/driver/");
  const isAdminPath = next === "/admin" || next.startsWith("/admin/");

  if (role === "admin") return isAdminPath ? next : "/admin";
  if (role === "driver") return isDriverPath || isAdminPath ? next : "/account/driver";
  if (role === "rider" && (isDriverPath || isAdminPath)) return "/account";
  return next;
}
