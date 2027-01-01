// Grey placeholder blocks shown while data loads, shaped like the content
// they stand in for, so the layout doesn't jump when it arrives.
export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-sm bg-wash-200 ${className}`} />;
}

// Stands in for a DataList's rows, inside its card.
export function ListSkeleton({ rows = 8 }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-line px-4 py-5 last:border-b-0 md:px-5">
          <SkeletonBlock className="h-3 w-1/4" />
          <SkeletonBlock className="h-3 w-1/5" />
          <SkeletonBlock className="hidden h-3 w-1/6 md:block" />
          <SkeletonBlock className="ml-auto h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

// The same with a card around it, for a page that has nothing to show yet.
export function CardSkeleton({ rows }) {
  return (
    <div className="card overflow-hidden">
      <ListSkeleton rows={rows} />
    </div>
  );
}

// Whole-page placeholder: used while a page's code or first data loads.
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-5" role="status" aria-label="Loading">
      <SkeletonBlock className="h-8 w-44" />
      <CardSkeleton rows={6} />
    </div>
  );
}
