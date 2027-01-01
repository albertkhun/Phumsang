// One topic on the Settings page, in a card: what it is on the left, its fields on the right.
export default function SettingsGroup({ title, note, children }) {
  return (
    <section className="grid grid-cols-1 card gap-x-10 gap-y-4 p-4 md:p-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold text-ink-900">{title}</h2>
        {note && <p className="mt-1 text-ink-500">{note}</p>}
      </div>
      <div className="flex min-w-0 max-w-2xl flex-col gap-5">{children}</div>
    </section>
  );
}
