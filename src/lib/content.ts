// Labels for ProX IQ lessons and the spending guide.
import { SPORTS } from "@/lib/athletes";

/** Sports a lesson or listing can be tagged with ("" = all sports). */
export const SPORT_TAGS = SPORTS.filter((s) => s.value !== "other").map((s) => ({ value: s.value, label: s.label }));

export function sportTagLabel(sport: string | null, allLabel = "All sports") {
  return SPORT_TAGS.find((s) => s.value === sport)?.label ?? allLabel;
}

export const LISTING_TYPES = [
  { value: "club", label: "Club" },
  { value: "camp", label: "Camp" },
  { value: "trainer", label: "Trainer" },
  { value: "showcase", label: "Showcase" },
] as const;

export const RATINGS = [
  { value: "worth_it", label: "Worth it", tone: "success" },
  { value: "depends", label: "Depends", tone: "warning" },
  { value: "skip", label: "Skip", tone: "danger" },
] as const;

export function ratingOf(value: string) {
  return RATINGS.find((r) => r.value === value) ?? RATINGS[1];
}

export function typeLabel(value: string) {
  return LISTING_TYPES.find((t) => t.value === value)?.label ?? value;
}

/** Only allow http(s) links to be shown as clickable. */
export function safeLink(raw: string | null | undefined) {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
