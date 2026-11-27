export default function Loader({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-ink-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-sand-300 border-t-lake-800" aria-hidden="true" />
      {label}
    </div>
  );
}
