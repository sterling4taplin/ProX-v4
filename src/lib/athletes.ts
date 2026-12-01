// Shared athlete profile helpers (safe for server and browser).

export const POSITIONS = [
  { value: "PG", label: "Point guard" },
  { value: "SG", label: "Shooting guard" },
  { value: "SF", label: "Small forward" },
  { value: "PF", label: "Power forward" },
  { value: "C", label: "Center" },
] as const;

export const TEAM_TYPES = [
  { value: "school", label: "School" },
  { value: "club", label: "Club / AAU" },
  { value: "rec", label: "Rec league" },
  { value: "other", label: "Other" },
] as const;

export type TeamType = (typeof TEAM_TYPES)[number]["value"];

export const INTAKE_STEPS = [
  { step: 1, title: "Basics", blurb: "Position, height and graduation year." },
  { step: 2, title: "School & teams", blurb: "Where they play now." },
  { step: 3, title: "Training & goals", blurb: "Who they train with and what they're aiming for." },
  { step: 4, title: "Budget & health", blurb: "Private to parents and your advisor." },
] as const;

export type AthleteRow = {
  id: string;
  family_id: string;
  user_id: string | null;
  name: string;
  birth_year: number;
  position: string | null;
  height_inches: number | null;
  school: string | null;
  grad_year: number | null;
  goals: string | null;
  past_injuries: string | null;
  intake_step: number;
};

export const ATHLETE_COLUMNS =
  "id, family_id, user_id, name, birth_year, position, height_inches, school, grad_year, goals, past_injuries, intake_step";

/** "Profile complete" = screens 1–3 filled. Teams/trainers optional. */
export function isProfileComplete(
  a: Pick<AthleteRow, "position" | "height_inches" | "grad_year" | "school" | "goals">,
) {
  return Boolean(a.position && a.height_inches && a.grad_year && a.school?.trim() && a.goals?.trim());
}

export function positionLabel(value: string | null) {
  return POSITIONS.find((p) => p.value === value)?.label ?? null;
}

export function teamTypeLabel(value: string) {
  return TEAM_TYPES.find((t) => t.value === value)?.label ?? value;
}

export function formatHeight(inches: number | null) {
  if (!inches) return null;
  return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
}

export function formatMoney(dollars: number | null | undefined) {
  if (dollars === null || dollars === undefined) return null;
  return `$${dollars.toLocaleString("en-US")}`;
}

/** Parse an optional whole-dollar amount like "$1,200". Empty → null. Invalid → NaN. */
export function parseMoney(raw: unknown): number | null {
  const text = String(raw ?? "").replace(/[$,\s]/g, "");
  if (!text) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN;
  return Math.round(Number(text));
}

export function gradYearOptions(now = new Date()) {
  const y = now.getFullYear();
  return Array.from({ length: 9 }, (_, i) => y + i);
}

/** Next intake screen to show, or null if finished. */
export function nextIntakeStep(intakeStep: number) {
  return intakeStep >= 4 ? null : intakeStep + 1;
}
