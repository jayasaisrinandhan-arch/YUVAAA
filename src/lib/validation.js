export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const strength = (p) => [p.length >= 8, /[a-z]/.test(p) && /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
export function passwordError(p, c) {
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Use at least 8 characters with a letter and a number.";
  if (p !== c) return "Passwords do not match.";
  return "";
}
