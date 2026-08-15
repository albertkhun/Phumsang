import useAdminBookings from './useAdminBookings';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';

const filters = ['all', 'pending_payment', 'confirmed', 'completed', 'cancelled'];

const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function BookingsMobile() {
  const { statusFilter, setStatusFilter, bookings, loading, error } = useAdminBookings();

  return (
    <div className="px-5 py-5">
      <h1 className="font-display text-2xl text-ink-900">Bookings</h1>

      <div className="mt-4 flex gap-2 overflow-x-auto">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium capitalize ${
              statusFilter === f ? 'bg-lake-600 text-white' : 'bg-white text-ink-700'
            }`}
          >
            {f.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {loading && <Loader label="Loading bookings..." />}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!loading && bookings.length === 0 && <EmptyState title="No bookings found" />}
        {bookings.map((b) => (
          <div key={b._id} className="card p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-lake-600">
                {b.bookingId}
              </p>
              <span className="rounded-full bg-ink-500/10 px-2.5 py-0.5 text-[11px] capitalize text-ink-700">
                {b.status.replace('_', ' ')}
              </span>
            </div>
            <p className="mt-1 font-medium text-ink-900">{b.homestay?.title}</p>
            <p className="text-xs text-ink-500">
              {b.guest?.fullName || b.guest?.phone} &middot; {b.guestCount} guests
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {b.slots.map((s) => (
                <span
                  key={`${s.date}-${s.period}`}
                  className="rounded-full bg-lake-50 px-2.5 py-1 text-[11px] text-lake-700"
                >
                  {formatDate(s.date)} &middot; <span className="capitalize">{s.period}</span>
                </span>
              ))}
            </div>
            <p className="mt-2 text-sm font-semibold text-ink-900">&#8377;{b.advanceAmount}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
