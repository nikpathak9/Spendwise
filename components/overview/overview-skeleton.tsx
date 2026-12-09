export default function OverviewSkeleton() {
  return (
    <section
      className="overview-skeleton"
      role="status"
      aria-label="Loading your month"
    >
      <span className="sr-only">Loading your month…</span>
      <div className="overview-skeleton-hero" />
      <div className="overview-skeleton-tiles">
        <span />
        <span />
        <span />
      </div>
      <div className="overview-skeleton-lists">
        <span />
        <span />
      </div>
    </section>
  );
}
