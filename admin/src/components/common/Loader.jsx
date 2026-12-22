export default function Loader({ label = 'Loading' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-500" role="status">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-sand-200 border-t-lake-500" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
