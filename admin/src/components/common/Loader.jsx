export default function Loader({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-2.5 py-8 text-ink-500" role="status">
      <div className="h-4 w-4 animate-spin rounded-full [animation-duration:600ms] border-2 border-wash-200 border-t-lake-700" />
      <p>{label}</p>
    </div>
  );
}
