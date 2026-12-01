// Shown instantly while a signed-in page loads, so taps never feel ignored.
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-32 animate-pulse rounded-2xl bg-hero/90" />
      <div className="h-24 animate-pulse rounded-2xl border border-line bg-card" />
      <div className="h-24 animate-pulse rounded-2xl border border-line bg-card" />
      <div className="h-24 animate-pulse rounded-2xl border border-line bg-card" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
