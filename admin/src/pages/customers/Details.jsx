import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCustomer, setUserStatus } from '../../api/adminApi';
import Loader from '../../components/common/Loader';
import { Badge, StatCard, Notice } from '../../components/ui';
import BookingHistory from '../people/BookingHistory';
import { inr, fmtDateTime, formatPhone } from '../../utils/format';

export default function CustomerDetails() {
  const { id } = useParams();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    getCustomer(id).then((res) => setC(res.data)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const toggle = async () => {
    try {
      await setUserStatus(id, !c.isActive);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!c) return <div className="px-4 py-6 md:px-10">{error ? <Notice tone="red">{error}</Notice> : <Loader />}</div>;
  const live = c.bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));

  return (
    <div className="px-4 py-6 md:px-10 md:py-8">
      <Link to="/customers" className="text-sm text-lake-700">&larr; All customers</Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink-900 md:text-3xl">{c.fullName || 'Customer'}</h1>
          <p className="text-sm text-ink-500">{c.email} · {formatPhone(c.phone) || 'No phone yet'}</p>
          <p className="text-xs text-ink-500">Registered {fmtDateTime(c.createdAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={c.isActive ? 'green' : 'red'}>{c.isActive ? 'Active' : 'Deactivated'}</Badge>
          <button className="btn-secondary !px-4 !py-2" onClick={toggle}>{c.isActive ? 'Deactivate account' : 'Activate account'}</button>
        </div>
      </div>
      {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}
      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard label="Bookings" value={live.length} tone="ink" />
        <StatCard label="Cancelled" value={c.bookings.filter((b) => b.status === 'cancelled').length} tone="red" />
        <StatCard label="Booking value" value={inr(live.reduce((s, b) => s + b.totalAmount - (b.discountAmount || 0), 0))} />
      </div>
      <div className="mt-5">
        <BookingHistory bookings={c.bookings} />
      </div>
    </div>
  );
}
