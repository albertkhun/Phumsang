import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getHomestay, updateHomestay, setHomestayStatus } from '../../api/adminApi';
import { Page, Section, Facts, Field, Figures, Notice, Status, Tag, toast } from '../../components/ui';
import { inr, formatPhone } from '../../utils/format';
import { LISTING_STATUS, statusOf } from '../../utils/status';
import { CardSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';
import { dayHours, nightHours } from '../../utils/stayTimes';
import ManagePortalButton from '../../components/owners/ManagePortalButton';

const GUEST_SITE_URL = import.meta.env.VITE_GUEST_SITE_URL || 'http://localhost:5173';
const back = { to: '/homestays', label: 'All homestays' };
const EDITABLE = ['title', 'description', 'address', 'rooms', 'maxGuests', 'dayPrice', 'nightPrice', 'kitchenCharge', 'boatPickupCharge', 'contactName', 'contactPhone'];

export default function HomestayDetails() {
  const { id } = useParams();
  const shownId = useRef(id);
  shownId.current = id;
  const [h, setH] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
      toast('Listing updated');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const setTo = async (next, undo) => {
    try {
      await setHomestayStatus(id, next);
      if (shownId.current === id) load(); // Undo can come after moving on
      toast(next === 'active' ? 'This homestay is shown to guests' : 'This homestay is hidden from guests', { undo });
    } catch (err) {
      toast(err.message, { error: true });
    }
  };
  const toggle = () => setTo(h.status === 'active' ? 'inactive' : 'active', () => setTo(h.status));

  if (!h) return <Page title="Homestay" back={back}>{error ? <Notice tone="bad">{error}</Notice> : <CardSkeleton />}</Page>;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const number = (k, label, min = '0') => (
    <Field label={label}><input className="input" type="number" min={min} value={form[k]} onChange={set(k)} /></Field>
  );
  const status = statusOf(LISTING_STATUS, h.status);
  const times = h.stayTimes || h.defaultStayTimes;
  const photos = [h.coverImage, ...(h.images || [])].filter(Boolean);

  return (
    <Page
      back={back}
      title={h.title}
      aside={<Status tone={status.tone}>{status.label}</Status>}
      subtitle={h.address}
      actions={
        <>
          <a className="btn-secondary" href={`${GUEST_SITE_URL}/${h.slug || `homestays/${h._id}`}`} target="_blank" rel="noreferrer">
            View on website
          </a>
          <button type="button" className="btn-secondary" onClick={toggle}>
            {h.status === 'active' ? 'Deactivate' : 'Activate'}
          </button>
          {!editing && (
            <button type="button" className="btn-primary" onClick={() => setEditing(true)}>
              Edit listing
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4 md:gap-5">
        {error && <Notice tone="bad">{error}</Notice>}

        <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            {editing ? (
              <Section title="Edit listing">
                <form onSubmit={save} className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <Field label="Name" className="col-span-full"><input className="input" value={form.title} onChange={set('title')} /></Field>
                  <Field label="Description" className="col-span-full"><textarea className="input" rows={8} value={form.description} onChange={set('description')} /></Field>
                  <Field label="Address or village" className="col-span-full"><input className="input" value={form.address} onChange={set('address')} /></Field>
                  {number('dayPrice', 'Day price (₹ per person)')}
                  {number('nightPrice', 'Night price (₹ per person)')}
                  {number('kitchenCharge', 'Kitchen charge (₹)')}
                  {number('boatPickupCharge', 'Boat pickup (₹)')}
                  {number('rooms', 'Rooms', '1')}
                  {number('maxGuests', 'Most guests', '1')}
                  <Field label="Contact name"><input className="input" value={form.contactName} onChange={set('contactName')} /></Field>
                  <Field label="Contact phone"><input className="input" value={form.contactPhone} onChange={set('contactPhone')} /></Field>
                  <div className="col-span-full flex gap-2">
                    <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
                    <button type="button" className="btn-secondary" onClick={() => { setEditing(false); load(); }}>Cancel</button>
                  </div>
                </form>
              </Section>
            ) : (
              <>
                <Figures
                  items={[
                    { label: 'Bookings', value: h.stats.bookingCount },
                    { label: 'Online', value: h.stats.onlineCount },
                    { label: 'Offline', value: h.stats.offlineCount },
                  ]}
                />
                <Section title="Description">
                  <p className="max-w-prose whitespace-pre-line text-base text-ink-700">{h.description}</p>
                </Section>
                <Section title="Amenities">
                  <p className="text-ink-700">{(h.amenities || []).join(', ') || 'None listed.'}</p>
                </Section>
              </>
            )}

            <Section title={`Photos (${photos.length})`}>
              <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
                {photos.map((img, i) => (
                  <a key={img.url} href={img.url} target="_blank" rel="noreferrer" aria-label={i === 0 ? 'Open cover photo' : `Open photo ${i + 1}`}>
                    <img src={cldUrl(img.url, 400)} loading="lazy" decoding="async" alt="" className="aspect-[4/3] w-full rounded object-cover" />
                  </a>
                ))}
              </div>
            </Section>
          </div>

          <aside className="flex min-w-0 flex-col gap-4 md:gap-5">
            <Section title="Listing">
              <Facts
                items={[
                  ['Day price', `${inr(h.dayPrice)} per person`],
                  ['Night price', `${inr(h.nightPrice)} per person`],
                  ['Kitchen charge', inr(h.kitchenCharge)],
                  ['Boat pickup', inr(h.boatPickupCharge)],
                  ['Rooms', h.rooms],
                  ['Most guests', h.maxGuests],
                  times && ['Day stay', dayHours(times)],
                  times && ['Night stay', nightHours(times)],
                  times && ['Times set by', <Link key="times" to="/settings" className="link">{h.stayTimes ? 'This homestay' : 'Settings, for all'}</Link>],
                  ['Contact', <>{h.contactName}<span className="sub block">{formatPhone(h.contactPhone)}</span></>],
                  ['Location', h.location?.lat ? (
                    <a key="map" className="link" href={`https://www.google.com/maps?q=${h.location.lat},${h.location.lng}`} target="_blank" rel="noreferrer">
                      Open map
                    </a>
                  ) : 'Not set'],
                ]}
              />
            </Section>
            <Section title="Owner">
              {h.owner ? (
                <div>
                  <p className="flex items-center gap-2">
                    <Link to={`/owners/${h.owner._id}`} className="link">{h.owner.fullName}</Link>
                    <Tag>{h.owner.plan === 'pro' ? 'Pro' : 'Basic'}</Tag>
                  </p>
                  <p className="mt-0.5 text-ink-700">{formatPhone(h.owner.phone)}</p>
                  <p className="text-ink-700 [overflow-wrap:anywhere]">{h.owner.email}</p>
                  {h.pausedForPlan && <p className="mt-2 text-warn">Not listed, because the owner is on Basic.</p>}
                  <div className="mt-3"><ManagePortalButton owner={h.owner} onError={setError} /></div>
                </div>
              ) : (
                <p className="text-ink-500">No owner linked.</p>
              )}
            </Section>
          </aside>
        </div>
      </div>
    </Page>
  );
}
