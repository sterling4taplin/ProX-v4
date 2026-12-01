import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteListing } from "../../actions";
import { ListingForm, type ListingRow } from "../../ListingForm";

export default async function EditListingPage({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  const profile = await requireProfile();
  if (profile.role !== "advisor") redirect("/guide");
  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("guide_listings")
    .select("id, name, type, rating, sport, website, cost, region, take")
    .eq("id", listingId)
    .maybeSingle();
  if (!listing) notFound();
  return (
    <div className="space-y-4">
      <Link href="/guide" className="inline-flex min-h-tap items-center text-sm font-medium text-accent">← Spending guide</Link>
      <h1 className="text-3xl">Edit listing</h1>
      <ListingForm listing={listing as ListingRow} />
      <form action={deleteListing}>
        <input type="hidden" name="id" value={listing.id} />
        <ConfirmSubmit message="Delete this listing from the guide?" className="min-h-tap w-full rounded-xl font-semibold text-danger">
          Delete listing
        </ConfirmSubmit>
      </form>
    </div>
  );
}
