/**
 * We only store birth YEAR, so age is "the age they turn this year".
 * Rule (also enforced in the database):
 *   under 13 this year  → no login ("parent-managed")
 *   turns 13 this year  → login allowed only if the parent confirms 13+
 *   14+ this year       → login allowed
 */
export type LoginEligibility = "too_young" | "needs_confirm" | "eligible";

export function ageThisYear(birthYear: number, now = new Date()) {
  return now.getFullYear() - birthYear;
}

export function loginEligibility(birthYear: number, now = new Date()): LoginEligibility {
  const age = ageThisYear(birthYear, now);
  if (age < 13) return "too_young";
  if (age === 13) return "needs_confirm";
  return "eligible";
}
