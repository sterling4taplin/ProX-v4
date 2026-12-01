import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LISTING_TYPES, SPORT_TAGS, ratingOf, safeLink, sportTagLabel, typeLabel } from "@/lib/content";
import { ButtonLink, Card, HeroPanel, Notice, Tag } from "@/components/ui";

type Listing = {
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

const RATING_ORDER = { worth_it: 0, depends: 1, skip: 2 } as Record<string, number>;

export default async function GuidePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; sport?: string; q?: string; saved?: string }>;
}) {
  const sp = await searchParams;
  const profile = await requireProfile();
  const supabase = await createClient();
  const isAdvisor = profile.role === "advisor";

  const [{ data }, newRequests] = await Promise.all([
    supabase.from("guide_listings").select("id, name, type, rating, sport, website, cost, region, take").order("name"),
    isAdvisor
      ? supabase.from("guide_requests").select("id", { count: "exact", head: true }).eq("status", "new")
      : Promise.resolve({ count: 0 }),
  ]);
  const all = (data ?? []) as Listing[];

  const type = LISTING_TYPES.some((t) => t.value === sp.type) ? sp.type : "";
  const sport = SPORT_TAGS.some((s) => s.value === sp.sport) ? sp.sport : "";
  const q = (sp.q ?? "").trim().toLowerCase();
  const listings = all
    .filter((l) => !type || l.type === type)
    // A sport filter also shows multi-sport listings.
    .filter((l) => !sport || !l.sport || l.sport === sport)
    .filter((l) => !q || l.name.toLowerCase().includes(q) || (l.region ?? "").toLowerCase().includes(q))
    .sort((a, b) => (RATING_ORDER[a.rating] ?? 1) - (RATING_ORDER[b.rating] ?? 1) || a.name.localeCompare(b.name));

  const href = (o: { type?: string; sport?: string }) => {
    const p = new URLSearchParams();
    const t = o.type ?? type;
    const s = o.sport ?? sport;
    if (t) p.set("type", t);
    if (s) p.set("sport", s);
    if (sp.q) p.set("q", sp.q);
    const str = p.toString();
    return `/guide${str ? `?${str}` : ""}`;
  };
  const usedSports = SPORT_TAGS.filter((s) => all.some((l) => l.sport === s.value));

  return (
    <div className="space-y-4">
      <HeroPanel>
        <p className="text-sm font-semibold uppercase tracking-wide text-highlight">Spending guide</p>
        <h1 className="mt-1 text-3xl text-white">Spend smarter</h1>
        <p className="mt-2 text-white/80">
          Clubs, camps, trainers and showcases, rated by your advisor: <span className="text-highlight">Worth it</span>,
          Depends, or Skip.
        </p>
      </HeroPanel>

      {sp.saved ? <Notice tone="success">Listing saved.</Notice> : null}
      {isAdvisor ? (
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink href="/guide/new">+ Add listing</ButtonLink>
          <ButtonLink href="/guide/requests" variant="secondary">
            Requests{newRequests.count ? ` (${newRequests.count} new)` : ""}
          </ButtonLink>
        </div>
      ) : profile.role === "parent" ? (
        <ButtonLink href="/guide/ask" variant="secondary">
          Ask about a program
        </ButtonLink>
      ) : null}

      <form action="/guide" className="flex gap-2" role="search">
        {type ? <input type="hidden" name="type" value={type} /> : null}
        {sport ? <input type="hidden" name="sport" value={sport} /> : null}
        <label className="flex-1">
          <span className="sr-only">Search by name or region</span>
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Search name or region"
            className="min-h-tap w-full rounded-xl border border-line bg-card px-3 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </label>
        <button type="submit" className="min-h-tap rounded-xl bg-accent px-4 font-semibold text-white">
          Search
        </button>
      </form>

      <div className="flex flex-wrap gap-2" aria-label="Filter by type">
        <Chip href={href({ type: "" })} active={!type}>All types</Chip>
        {LISTING_TYPES.map((t) => (
          <Chip key={t.value} href={href({ type: t.value })} active={type === t.value}>
            {t.label}s
          </Chip>
        ))}
      </div>
      {usedSports.length ? (
        <div className="flex flex-wrap gap-2" aria-label="Filter by sport">
          <Chip href={href({ sport: "" })} active={!sport}>All sports</Chip>
          {usedSports.map((s) => (
            <Chip key={s.value} href={href({ sport: s.value })} active={sport === s.value}>
              {s.label}
            </Chip>
          ))}
        </div>
      ) : null}

      {listings.length === 0 ? (
        <Card>
          <p className="text-muted">
            {all.length === 0
              ? isAdvisor
                ? "No listings yet. Add the first program you've rated."
                : "Your advisor is building the guide. Check back soon."
              : "Nothing matches. Try another filter or search."}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {listings.map((l) => (
            <li key={l.id}>
              <ListingCard listing={l} editHref={isAdvisor ? `/guide/${l.id}/edit` : null} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-tap items-center rounded-full border px-4 text-sm font-semibold ${
        active ? "border-accent bg-accent text-white" : "border-line bg-card text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function ListingCard({ listing: l, editHref }: { listing: Listing; editHref: string | null }) {
  const rating = ratingOf(l.rating);
  const link = safeLink(l.website);
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl">{l.name}</h2>
          <p className="text-sm text-muted">
            {[typeLabel(l.type), sportTagLabel(l.sport, "Multi-sport"), l.region].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Tag tone={rating.tone}>{rating.label}</Tag>
      </div>
      {l.cost ? <p className="mt-2 text-sm font-semibold">{l.cost}</p> : null}
      {l.take ? <p className="mt-2 whitespace-pre-line">{l.take}</p> : null}
      <div className="mt-2 flex flex-wrap gap-x-4">
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-tap items-center text-sm font-semibold text-accent">
            Website ↗
          </a>
        ) : null}
        {editHref ? (
          <Link href={editHref} className="inline-flex min-h-tap items-center text-sm font-semibold text-accent">
            Edit
          </Link>
        ) : null}
      </div>
    </section>
  );
}
