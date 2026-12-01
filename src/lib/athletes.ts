// Shared athlete profile helpers (safe for server and browser).

export const SPORTS = [
  {
    value: "basketball",
    label: "Basketball",
    positions: [
      { value: "PG", label: "Point guard" },
      { value: "SG", label: "Shooting guard" },
      { value: "SF", label: "Small forward" },
      { value: "PF", label: "Power forward" },
      { value: "C", label: "Center" },
    ],
  },
  {
    value: "soccer",
    label: "Soccer",
    positions: [
      { value: "GK", label: "Goalkeeper" },
      { value: "DEF", label: "Defender" },
      { value: "MID", label: "Midfielder" },
      { value: "FWD", label: "Forward" },
    ],
  },
  {
    value: "baseball_softball",
    label: "Baseball / Softball",
    positions: [
      { value: "P", label: "Pitcher" },
      { value: "C", label: "Catcher" },
      { value: "IF", label: "Infield" },
      { value: "OF", label: "Outfield" },
    ],
  },
  {
    value: "football",
    label: "Football",
    positions: [
      { value: "QB", label: "Quarterback" },
      { value: "RB", label: "Running back" },
      { value: "WR", label: "Wide receiver" },
      { value: "TE", label: "Tight end" },
      { value: "OL", label: "Offensive line" },
      { value: "DL", label: "Defensive line" },
      { value: "LB", label: "Linebacker" },
      { value: "DB", label: "Defensive back" },
      { value: "KP", label: "Kicker / Punter" },
    ],
  },
  {
    value: "volleyball",
    label: "Volleyball",
    positions: [
      { value: "S", label: "Setter" },
      { value: "OH", label: "Outside hitter" },
      { value: "OPP", label: "Opposite" },
      { value: "MB", label: "Middle blocker" },
      { value: "L", label: "Libero / DS" },
    ],
  },
  // "Other": the parent types the sport name and position.
  { value: "other", label: "Other sport", positions: [] },
] as const;

export type SportValue = (typeof SPORTS)[number]["value"];

export type AthleteSport = {
  id: string;
  athlete_id: string;
  sport: string;
  other_sport: string | null;
  position: string | null;
  is_primary: boolean;
};

export const SPORT_COLUMNS = "id, athlete_id, sport, other_sport, position, is_primary";

export function sportName(s: Pick<AthleteSport, "sport" | "other_sport">) {
  if (s.sport === "other") return s.other_sport?.trim() || "Other sport";
  return SPORTS.find((x) => x.value === s.sport)?.label ?? s.sport;
}

export function sportPositionLabel(s: Pick<AthleteSport, "sport" | "position">) {
  if (!s.position) return null;
  const sport = SPORTS.find((x) => x.value === s.sport);
  return sport?.positions.find((p) => p.value === s.position)?.label ?? s.position;
}

/** Primary sport first, then the rest in the order entered. */
export function sortSports<T extends Pick<AthleteSport, "is_primary">>(sports: T[]) {
  return [...sports].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
}

export const TEAM_TYPES = [
  { value: "school", label: "School" },
  { value: "club", label: "Club / AAU" },
  { value: "rec", label: "Rec league" },
  { value: "other", label: "Other" },
] as const;

export type TeamType = (typeof TEAM_TYPES)[number]["value"];

export const INTAKE_STEPS = [
  { step: 1, title: "Sports & basics", blurb: "Sports, positions, height and graduation year." },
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
  height_inches: number | null;
  school: string | null;
  grad_year: number | null;
  goals: string | null;
  past_injuries: string | null;
  intake_step: number;
};

export const ATHLETE_COLUMNS =
  "id, family_id, user_id, name, birth_year, height_inches, school, grad_year, goals, past_injuries, intake_step";

/**
 * "Profile complete" = screens 1–3 filled: a primary sport with a position,
 * height, grad year, school and goals. Teams/trainers optional.
 */
export function isProfileComplete(
  a: Pick<AthleteRow, "height_inches" | "grad_year" | "school" | "goals">,
  sports: Pick<AthleteSport, "is_primary" | "position">[],
) {
  const primary = sports.find((s) => s.is_primary);
  return Boolean(
    primary?.position?.trim() && a.height_inches && a.grad_year && a.school?.trim() && a.goals?.trim(),
  );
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
