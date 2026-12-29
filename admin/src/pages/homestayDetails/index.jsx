import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getHomestay, updateHomestay, setHomestayStatus } from '../../api/adminApi';
import { Badge, Field, Notice, StatCard, BackLink } from '../../components/ui';
import { inr } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';
import { dayHours, nightHours } from '../../utils/stayTimes';
import ManagePortalButton from '../../components/owners/ManagePortalButton';

const GUEST_SITE_URL = import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173';
const EDITABLE = ['title', 'description', 'address', 'rooms', 'maxGuests', 'dayPrice', 'nightPrice', 'kitchenCharge', 'boatPickupCharge', 'contactName', 'contactPhone'];

export default function HomestayDetails() {
  const { id } = useParams();
  const [h, setH] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    getHomestay(id)
      .then((res) => {
        setH(res.data);
        setForm(Object.fromEntries(EDITABLE.map((k) => [k, res.data[k] ?? ''])));
      })
      .catch((err) => setError(err.message));
  }, [id]);
  useEffect(load, [load]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateHomestay(id, form);
      setEditing(false);
      setNotice('Listing updated.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    try {
      await setHomestayStatus(id, h.status === 'active' ? 'inactive' : 'active');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!h) return <div className="page">{error ? <Notice tone="red">{error}</Notice> : <PageSkeleton />}</div>;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="page">
      <BackLink to="/homestays">All homestays</BackLink>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-900 md:text-[28px]">{h.title}</h1>
          <p className="text-sm text-ink-500">{h.address}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={h.status === 'active' ? 'green' : 'ink'}>{h.status}</Badge>
          <a className="btn-secondary" href={`${GUEST_SITE_URL}/${h.slug || `homestays/${h._id}`}`} target="_blank" rel="noreferrer">
            View public listing
          </a>
          <button className="btn-secondary" onClick={toggle}>
            {h.status === 'active' ? 'Deactivate' : 'Activate'}
          </button>
          {!editing && (
            <button className="btn-primary" onClick={() => setEditing(true)}>
              Edit listing
            </button>
          )}
        </div>
      </div>

      {notice && <div className="mt-4"><Notice tone="green">{notice}</Notice></div>}
      {error && <div className="mt-4"><Notice tone="red">{error}</Notice></div>}

      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard label="Bookings" value={h.stats.bookingCount} tone="ink" />
        <StatCard label="Online" value={h.stats.onlineCount} />
        <StatCard label="Offline" value={h.stats.offlineCount} tone="amber" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-5">
          <div className="card overflow-hidden">
            <div className="grid grid-cols-3 gap-1 md:grid-cols-4">
              {[h.coverImage, ...(h.images || [])].filter(Boolean).map((img, i) => (
                <a key={img.url} href={img.url} target="_blank" rel="noreferrer" className={i === 0 ? 'col-span-2 row-span-2' : ''}>
                  <img src={cldUrl(img.url, 500)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover" />
                </a>
              ))}
            </div>
          </div>

          {editing ? (
            <form onSubmit={save} className="card grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
              <Field label="Name" className="md:col-span-2"><input className="input" value={form.title} onChange={set('title')} /></Field>
              <Field label="Description" className="md:col-span-2"><textarea className="input min-h-[120px]" value={form.description} onChange={set('description')} /></Field>
              <Field label="Address / village" className="md:col-span-2"><input className="input" value={form.address} onChange={set('address')} /></Field>
              <Field label="Rooms"><input className="input" type="number" min="1" value={form.rooms} onChange={set('rooms')} /></Field>
              <Field label="Max guests"><input className="input" type="number" min="1" value={form.maxGuests} onChange={set('maxGuests')} /></Field>
              <Field label="Day price (₹ per person)"><input className="input" type="number" min="0" value={form.dayPrice} onChange={set('dayPrice')} /></Field>
              <Field label="Night price (₹ per person)"><input className="input" type="number" min="0" value={form.nightPrice} onChange={set('nightPrice')} /></Field>
              <Field label="Kitchen charge (₹)"><input className="input" type="number" min="0" value={form.kitchenCharge} onChange={set('kitchenCharge')} /></Field>
              <Field label="Boat pickup charge (₹)"><input className="input" type="number" min="0" value={form.boatPickupCharge} onChange={set('boatPickupCharge')} /></Field>
              <Field label="Contact name"><input className="input" value={form.contactName} onChange={set('contactName')} /></Field>
              <Field label="Contact phone"><input className="input" value={form.contactPhone} onChange={set('contactPhone')} /></Field>
              <div className="flex gap-2 md:col-span-2">
                <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
                <button type="button" className="btn-secondary" onClick={() => { setEditing(false); load(); }}>Cancel</button>
              </div>
            </form>
          ) : (
            <div className="card p-5">
              <h2 className="font-semibold text-lg text-ink-900">About</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-ink-700">{h.description}</p>
              <h3 className="mt-5 text-sm font-semibold text-ink-900">Amenities</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {(h.amenities || []).length === 0 && <span className="text-sm text-ink-500">None listed.</span>}
                {(h.amenities || []).map((a) => <Badge key={a} tone="ink">{a}</Badge>)}
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card divide-y divide-line px-5 text-sm">
            {[
              ['Day price', `${inr(h.dayPrice)} / person`],
              ['Night price', `${inr(h.nightPrice)} / person`],
              ...(h.stayTimes || h.defaultStayTimes
                ? [
                    ['Day stay', dayHours(h.stayTimes || h.defaultStayTimes)],
                    ['Night stay', nightHours(h.stayTimes || h.defaultStayTimes)],
                    ['Check-in times', (
                      <Link key="times" to="/settings" className="text-lake-700">
                        {h.stayTimes ? 'Separate for this homestay' : 'Default'}
                      </Link>
                    )],
                  ]
                : []),
              ['Rooms', h.rooms],
              ['Max guests', h.maxGuests],
              ['Kitchen charge', inr(h.kitchenCharge)],
              ['Boat pickup', inr(h.boatPickupCharge)],
              ['Contact', `${h.contactName} · ${h.contactPhone}`],
              ['Location', h.location?.lat ? (
                <a key="map" className="text-lake-700" href={`https://www.google.com/maps?q=${h.location.lat},${h.location.lng}`} target="_blank" rel="noreferrer">
                  Open map
                </a>
              ) : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <span className="text-ink-500">{k}</span>
                <span className="text-right font-medium text-ink-900">{v}</span>
              </div>
            ))}
          </div>
          <div className="card p-5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Linked owner</p>
            {h.owner ? (
              <>
                <Link to={`/owners/${h.owner._id}`} className="mt-1 block">
                  <p className="font-medium text-ink-900">{h.owner.fullName}</p>
                  <p className="text-ink-500">{[h.owner.phone, h.owner.email].filter(Boolean).join(' · ')}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone={h.owner.plan === 'pro' ? 'violet' : 'ink'}>{h.owner.plan === 'pro' ? 'Pro' : 'Basic'}</Badge>
                    {h.pausedForPlan && <Badge tone="amber">Not listed — owner on Basic</Badge>}
                  </p>
                </Link>
                <ManagePortalButton owner={h.owner} onError={setError} className="btn-secondary mt-3 w-full !py-2" />
              </>
            ) : (
              <p className="mt-1 text-ink-500">—</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
