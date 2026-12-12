// Shared by the sign-up form (live hints) and the server actions (the real check).

export const ROLES = ["rider", "driver"] as const;
export type Role = (typeof ROLES)[number];

export const isRole = (value: unknown): value is Role => ROLES.includes(value as Role);

export const PASSWORD_RULES = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 && p.length <= 72 },
  { id: "letter", label: "A letter", test: (p: string) => /[a-z]/i.test(p) },
  { id: "number", label: "A number", test: (p: string) => /\d/.test(p) },
] as const;

export function passwordError(password: string): string | undefined {
  if (password.length > 72) return "Use 72 characters or fewer.";
  const failed = PASSWORD_RULES.find((rule) => !rule.test(password));
  return failed ? "Use at least 8 characters, with a letter and a number." : undefined;
}

// South African mobile numbers, stored as +27 followed by 9 digits.
// Accepts "082 123 4567", "0821234567", "+27 82 123 4567" and "27821234567".
export function normalisePhone(input: string): string | undefined {
  const digits = input.replace(/[\s()-]/g, "");
  const match = digits.match(/^(?:\+?27|0)([6-8]\d{8})$/);
  return match ? `+27${match[1]}` : undefined;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Only same-site paths, so a crafted link can't send someone to another site after sign-in.
export function safeNextPath(value: unknown, fallback = "/account"): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : fallback;
}
