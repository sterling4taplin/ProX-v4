import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { safeLink } from "@/lib/content";
import { shortDate } from "@/lib/months";
import { ButtonLink, Card, PageTitle, Tag } from "@/components/ui";
import { setRequestStatus } from "../actions";

export default async function RequestsPage() {
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect("/guide");
  const supabase = await createClient();
  const [{ data: requests }, { data: families }] = await Promise.all([
    supabase.from("guide_requests").select("id, family_id, name, website, note, status, created_at").order("created_at", { ascending: false }),
    supabase.from("families").select("id, name"),
  ]);
  const familyName = (id: string) => families?.find((f) => f.id === id)?.name ?? "A family";
  const open = (requests ?? []).filter((r) => r.status === "new");
  const closed = (requests ?? []).filter((r) => r.status !== "new");

  return (
    <div className="space-y-4">
      <Link href="/guide" className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← Spending guide</Link>
      <PageTitle sub="Programs families asked you to rate. Families only see their own requests.">Requests</PageTitle>
      {open.length === 0 ? <Card><p className="text-muted">No new requests.</p></Card> : null}
      {open.map((r) => {
        const link = safeLink(r.website);
        const prefill = new URLSearchParams({ name: r.name, request: r.id, ...(link ? { website: link } : {}) });
        return (
          <Card key={r.id}>
            <p className="text-sm text-muted">{familyName(r.family_id)} · {shortDate(r.created_at.slice(0, 10))}</p>
            <h2 className="mt-1 text-xl">{r.name}</h2>
            {link ? (
              <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-tap items-center break-all text-sm font-medium text-accent">
                {link}
              </a>
            ) : null}
            {r.note ? <p className="mt-1 whitespace-pre-line">&ldquo;{r.note}&rdquo;</p> : null}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ButtonLink href={`/guide/new?${prefill}`}>Add to guide</ButtonLink>
              <form action={setRequestStatus}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="status" value="declined" />
                <button type="submit" className="min-h-tap w-full rounded-xl border border-line bg-card font-semibold">Not adding</button>
              </form>
            </div>
          </Card>
        );
      })}
      {closed.length ? (
        <details className="rounded-2xl border border-line bg-card p-4">
          <summary className="flex min-h-tap cursor-pointer items-center font-semibold text-accent">Handled ({closed.length})</summary>
          <ul className="mt-2 divide-y divide-line">
            {closed.map((r) => (
              <li key={r.id} className="flex min-h-tap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-medium">{r.name}</span>
                  <span className="block text-sm text-muted">{familyName(r.family_id)}</span>
                </span>
                <Tag tone={r.status === "added" ? "success" : "muted"}>{r.status === "added" ? "Added" : "Not adding"}</Tag>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
