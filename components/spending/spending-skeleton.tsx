export default function SpendingSkeleton() {
  return (
    <section
      className="spending-skeleton"
      role="status"
      aria-label="Loading monthly spending"
    >
      <span className="sr-only">Loading monthly spending…</span>
      <div className="spending-skeleton-controls" />
      <div className="spending-skeleton-summary">
        <span />
        <span />
        <span />
      </div>
      <div className="spending-skeleton-content">
        <span />
        <span />
      </div>
    </section>
  );
}
