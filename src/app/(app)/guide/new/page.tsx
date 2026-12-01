import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { ListingForm } from "../ListingForm";

export default async function NewListingPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; website?: string; request?: string }>;
}) {
  const sp = await searchParams;
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect("/guide");
  return (
    <div className="space-y-4">
      <Link href="/guide" className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← Spending guide</Link>
      <h1 className="text-3xl">Add a listing</h1>
      <ListingForm prefill={{ name: sp.name, website: sp.website }} requestId={sp.request} />
    </div>
  );
}
