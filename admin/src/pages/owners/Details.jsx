import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getOwner, setUserStatus, setOwnerPlan } from '../../api/adminApi';
import Loader from '../../components/common/Loader';
import MessageComposer from '../../components/booking/MessageComposer';
import { Badge, StatCard, Notice, FilterPills } from '../../components/ui';
import BookingHistory from '../people/BookingHistory';
import { inr, fmtDateTime, formatPhone } from '../../utils/format';

export default function OwnerDetails() {
  const { id } = useParams();
  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('all');

  const load = useCallback(() => {
    getOwner(id).then((res) => setO(res.data)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const toggle = async () => {
    try {
      await setUserStatus(id, !o.isActive);
      load();
    } catch (err) {
      setError(err.message);
    }
  };
  const changePlan = async (plan) => {
    try {
      const res = await setOwnerPlan(id, plan);
      setNotice(res.message);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!o) return <div className="px-4 py-6 md:px-10">{error ? <Notice tone="red">{error}</Notice> : <Loader />}</div>;
  const live = o.bookings.filter((b) => ['confirmed', 'completed'].includes(b.status));
  const offline = o.bookings.filter((b) => b.source === 'offline');
  const shown = tab === 'offline' ? offline : tab === 'online' ? o.bookings.filter((b) => b.source === 'online') : o.bookings;

  return (
    <div className="px-4 py-6 md:px-10 md:py-8">
      <Link to="/owners" className="text-sm text-lake-700">&larr; All owners</Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ink-900 md:text-3xl">{o.fullName}</h1>
          <p className="text-sm text-ink-500">{o.email} · {formatPhone(o.phone)}</p>
          <p className="text-xs text-ink-500">Owner since {fmtDateTime(o.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={o.isActive ? 'green' : 'red'}>{o.isActive ? 'Active' : 'Deactivated'}</Badge>
          <button className="btn-secondary !px-4 !py-2" onClick={toggle}>{o.isActive ? 'Deactivate account' : 'Activate account'}</button>
        </div>
      </div>
      {notice && <div className="mt-3"><Notice tone="green">{notice}</Notice></div>}
      {error && <div className="mt-3"><Notice tone="red">{error}</Notice></div>}

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Homestays" value={o.homestays.length} tone="ink" />
        <StatCard label="Bookings" value={live.length} />
        <StatCard label="Offline bookings" value={offline.length} tone="amber" />
        <StatCard label="Booking value" value={inr(live.reduce((s, b) => s + b.totalAmount - (b.discountAmount || 0), 0))} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          <section className="card p-5">
            <h2 className="font-display text-lg text-ink-900">Homestays</h2>
            <div className="mt-2 divide-y divide-ink-500/10">
              {o.homestays.length === 0 && <p className="py-3 text-sm text-ink-500">No homestay added yet.</p>}
              {o.homestays.map((h) => (
                <Link key={h._id} to={`/homestays/${h._id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-lake-50/50">
                  <div className="flex items-center gap-3">
                    {h.coverImage?.url && <img src={h.coverImage.url} alt="" className="h-10 w-14 rounded-md object-cover" />}
                    <div>
                      <p className="text-sm font-medium text-ink-900">{h.title}</p>
                      <p className="text-xs text-ink-500">{h.address}</p>
                    </div>
                  </div>
                  <Badge tone={h.status === 'active' ? 'green' : 'ink'}>{h.status}</Badge>
                </Link>
              ))}
            </div>
          </section>
          <div>
            <FilterPills value={tab} onChange={setTab} options={[{ value: 'all', label: 'All bookings' }, { value: 'online', label: 'Online' }, { value: 'offline', label: 'Offline' }]} />
            <div className="mt-3">
              <BookingHistory bookings={shown} showCustomer title={tab === 'offline' ? 'Offline bookings' : 'Booking history'} />
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="card p-5">
            <h2 className="font-display text-lg text-ink-900">Plan</h2>
            <p className="mt-1 text-xs text-ink-500">
              All features are open to every owner. Pro changes "depends on plan" coupons to PhumdhiX-funded. Switch after payment is received.
            </p>
            <div className="mt-3">
              <FilterPills value={o.plan} onChange={changePlan} options={[{ value: 'basic', label: 'Basic' }, { value: 'pro', label: 'Pro' }]} />
            </div>
            {o.planUpdatedAt && <p className="mt-2 text-xs text-ink-500">Changed {fmtDateTime(o.planUpdatedAt)}</p>}
          </section>
          {o.application && (
            <section className="card p-5 text-sm">
              <h2 className="font-display text-lg text-ink-900">Partner application</h2>
              <p className="mt-1 text-ink-700">{o.application.homestayName} · {o.application.location}</p>
              <p className="text-xs text-ink-500">Approved {fmtDateTime(o.application.reviewedAt)}</p>
              <Link className="mt-2 inline-block text-xs font-medium text-lake-700" to={`/applications?open=${o.application._id}`}>Open application →</Link>
            </section>
          )}
          <MessageComposer title="Welcome message → owner" name={o.fullName} phone={o.welcomeMessage.phone} template={o.welcomeMessage.text} />
        </aside>
      </div>
    </div>
  );
}
