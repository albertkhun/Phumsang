import { Link } from 'react-router-dom';
import { useState } from 'react';
import useCustomersData from './useCustomersData';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import SearchField from '../../components/common/SearchField';
import Icon from '../../components/common/Icon';
import { formatPhone } from '../../utils/format';
import { ListSkeleton } from '../../components/common/Skeleton';

const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function Customers() {
  const { customers, loading, error } = useCustomersData();
  const [search, setSearch] = useState('');

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (c.fullName || '').toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q);
  });

  return (
    <div className="page">
      <PageHeader
        title="Customers"
        description="Guests who have booked your homestay"
        actions={<SearchField value={search} onChange={setSearch} placeholder="Search name or phone" className="w-full sm:w-72" />}
      />

      {loading && <div className="mt-6"><ListSkeleton rows={6} mobile /></div>}
      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title={customers.length === 0 ? 'No customers yet' : 'No guests match your search'}
            subtitle={customers.length === 0 ? 'Guests appear here after their first booking' : undefined}
          />
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="card mt-6 overflow-hidden">
          <table className="hidden w-full text-sm md:table">
            <thead className="border-b border-line bg-sand-50">
              <tr>
                <th className="th pl-6">Guest</th>
                <th className="th">Phone</th>
                <th className="th text-right">Bookings</th>
                <th className="th">Last booking</th>
                <th className="th pr-6" aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((c) => (
                <tr key={c.guestId} className="group transition-colors hover:bg-sand-50">
                  <td className="py-3 pl-6 pr-4">
                    <Link to={`/customers/${encodeURIComponent(c.guestId)}`} className="font-medium text-ink-900 hover:underline">
                      {c.fullName || 'Guest'}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-700">{formatPhone(c.phone)}</td>
                  <td className="px-4 py-3 text-right text-ink-900">{c.totalBookings}</td>
                  <td className="px-4 py-3 text-ink-700">{formatDate(c.lastBookingAt)}</td>
                  <td className="py-3 pl-4 pr-6 text-right">
                    <Link
                      to={`/customers/${encodeURIComponent(c.guestId)}`}
                      className="link text-sm"
                      aria-label={`Booking history for ${c.fullName || 'guest'}`}
                    >
                      History
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-line md:hidden">
            {filtered.map((c) => (
              <li key={c.guestId}>
                <Link to={`/customers/${encodeURIComponent(c.guestId)}`} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">{c.fullName || 'Guest'}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-500">
                      <span className="font-mono">{formatPhone(c.phone)}</span> · {c.totalBookings}{' '}
                      {c.totalBookings === 1 ? 'booking' : 'bookings'} · last {formatDate(c.lastBookingAt)}
                    </p>
                  </div>
                  <Icon name="chevron_right" className="text-ink-300" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
