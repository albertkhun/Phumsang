// Grey placeholder blocks shown while data loads, shaped like the content
// they stand in for, so the layout doesn't jump when it arrives.
export function SkeletonBlock({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-sand-100 ${className}`} />;
}

// Stands in for a DataList: table rows on desktop, cards on mobile.
export function ListSkeleton({ rows = 6, mobile = false }) {
  if (mobile) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Loading">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="card flex flex-col gap-2 p-4">
            <SkeletonBlock className="h-4 w-1/2" />
            <SkeletonBlock className="h-3 w-3/4" />
            <SkeletonBlock className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="card overflow-hidden" role="status" aria-label="Loading">
      <div className="border-b border-line bg-sand-50 px-4 py-3">
        <SkeletonBlock className="h-3 w-1/4" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-line px-4 py-4 last:border-0">
          <SkeletonBlock className="h-4 w-1/4" />
          <SkeletonBlock className="h-4 w-1/5" />
          <SkeletonBlock className="h-4 w-1/6" />
          <SkeletonBlock className="ml-auto h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

// Whole-page placeholder: used while a page's code or first data loads.
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Loading">
      <SkeletonBlock className="h-7 w-48" />
      <SkeletonBlock className="h-4 w-72 max-w-full" />
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonBlock key={i} className="h-20" />
        ))}
      </div>
      <ListSkeleton rows={5} />
    </div>
  );
}
