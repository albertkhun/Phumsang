export default function MobileHeader({ onMenuClick }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-500/10 bg-sand-50/95 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink-900 transition active:scale-90"
          aria-label="Open menu"
        >
          <span className="material-symbols-outlined">menu</span>
        </button>

        <h1 className="font-display text-xl font-bold text-lake-800">PhumdhiX</h1>

        <button
          type="button"
          className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink-900 transition active:scale-90"
          aria-label="Notifications"
        >
          <span className="material-symbols-outlined">notifications</span>
        </button>
      </div>
    </header>
  );
}
