"use client";

import { useActionState } from "react";
import { saveListing } from "./actions";
import { LISTING_TYPES, RATINGS, SPORT_TAGS } from "@/lib/content";
import { Field, Notice, SelectField, TextAreaField } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export type ListingRow = {
  id: string;
  name: string;
  type: string;
  rating: string;
  sport: string | null;
  website: string | null;
  cost: string | null;
  region: string | null;
  take: string | null;
};

export function ListingForm({
  listing,
  prefill,
  requestId,
}: {
  listing?: ListingRow;
  prefill?: { name?: string; website?: string };
  requestId?: string;
}) {
  const [state, action] = useActionState(saveListing, undefined);
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-line bg-card p-4">
      {listing ? <input type="hidden" name="id" value={listing.id} /> : null}
      {requestId ? <input type="hidden" name="request_id" value={requestId} /> : null}
      <Field label="Name" name="name" defaultValue={listing?.name ?? prefill?.name ?? ""} placeholder="e.g. Bay Elite AAU" required />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Type" name="type" defaultValue={listing?.type ?? "club"}>
          {LISTING_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Sport" name="sport" defaultValue={listing?.sport ?? ""}>
          <option value="">Multi-sport</option>
          {SPORT_TAGS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </SelectField>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Your rating</legend>
        <div className="grid grid-cols-3 gap-2">
          {RATINGS.map((r) => (
            <label key={r.value} className="flex min-h-tap cursor-pointer items-center justify-center gap-2 rounded-xl border border-line font-semibold has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-white">
              <input type="radio" name="rating" value={r.value} defaultChecked={(listing?.rating ?? "depends") === r.value} className="sr-only" />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
      <TextAreaField label="Your take" name="take" defaultValue={listing?.take ?? ""} placeholder="Who it's right for, what to watch out for, what to ask before paying…" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cost" name="cost" defaultValue={listing?.cost ?? ""} placeholder="e.g. $2,400 / season" />
        <Field label="Region" name="region" defaultValue={listing?.region ?? ""} placeholder="e.g. East Bay" />
      </div>
      <Field label="Website (optional)" name="website" inputMode="url" defaultValue={listing?.website ?? prefill?.website ?? ""} placeholder="https://…" />
      {state?.error ? <Notice tone="error">{state.error}</Notice> : null}
      <SubmitButton pendingText="Saving…">{listing ? "Save listing" : "Add to guide"}</SubmitButton>
    </form>
  );
}
