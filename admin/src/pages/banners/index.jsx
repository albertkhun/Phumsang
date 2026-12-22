import { useCallback, useEffect, useMemo, useState } from 'react';
import { listBanners, createBanner, updateBanner, setBannerStatus, reorderBanners, deleteBanner, listAllHomestays, listCoupons } from '../../api/adminApi';
import { Page, Badge, Modal, Field, Notice, FilterPills } from '../../components/ui';
import EmptyState from '../../components/common/EmptyState';
import Loader from '../../components/common/Loader';
import BannerPreview from './BannerPreview';
import { fmtDateTime, toLocalInput } from '../../utils/format';

const TYPES = [
  { value: 'new_homestay', label: 'New Homestay', goes: 'Linked homestay', button: 'Explore Homestay' },
  { value: 'homestay_offer', label: 'Homestay Offer', goes: 'Linked homestay', button: 'Book Now' },
  { value: 'festival_offer', label: 'Festival Offer', goes: 'Explore page', button: 'Explore Offers' },
  { value: 'promo_code', label: 'Promo Code', goes: 'Explore page + copy code', button: 'Copy Code' },
  { value: 'instagram', label: 'Instagram', goes: 'Instagram link', button: 'Follow on Instagram' },
  { value: 'apply_partner', label: 'Apply as Partner', goes: '/become-partner', button: 'Apply as Partner' },
];
const typeLabel = (t) => (TYPES.find((x) => x.value === t) || {}).label || t;
const liveTone = { live: 'green', scheduled: 'violet', expired: 'red', draft: 'ink', inactive: 'ink' };

export default function Banners() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    listBanners()
      .then((res) => setRows(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  const move = async (index, delta) => {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setRows(next);
    try {
      await reorderBanners(next.map((b) => b._id));
    } catch (err) {
      setError(err.message);
      load();
    }
  };

  const changeStatus = async (b, status) => {
    try {
      await setBannerStatus(b._id, status);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async () => {
    try {
      await deleteBanner(deleting._id);
      setDeleting(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Page
      title="Banner Management"
      subtitle="The homepage marketing carousel. Visitors see active banners inside their schedule, in this order, changing every 3 seconds."
      actions={<button className="btn-primary !px-4 !py-2" onClick={() => setEditing({})}>+ New banner</button>}
    >
      {error && <div className="mb-3"><Notice tone="red">{error}</Notice></div>}
      {loading && rows.length === 0 && <Loader />}
      {!loading && rows.length === 0 && <EmptyState title="No banners yet" subtitle="The homepage shows the standard hero until a banner is live." />}
      <div className="flex flex-col gap-3">
        {rows.map((b, i) => (
          <div key={b._id} className="card flex flex-col gap-3 p-3 md:flex-row md:items-center md:p-4">
            <div className="flex items-center gap-3 md:w-[46%]">
              <div className="flex flex-col">
                <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-2 text-ink-500 disabled:opacity-25">▲</button>
                <span className="text-center text-xs text-ink-300">{i + 1}</span>
                <button aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="px-2 text-ink-500 disabled:opacity-25">▼</button>
              </div>
              {b.image?.url ? <img src={b.image.url} alt="" className="h-16 w-28 shrink-0 rounded-lg object-cover" /> : <span className="h-16 w-28 shrink-0 rounded-lg bg-sand-200" />}
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-900">{b.title}</p>
                <p className="truncate text-xs text-ink-500">{typeLabel(b.type)}{b.homestay ? ` · ${b.homestay.title}` : ''}{b.coupon ? ` · ${b.coupon.code}` : ''}</p>
              </div>
            </div>
            <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-ink-500">
                <Badge tone={liveTone[b.liveState]}>{b.liveState}</Badge>
                <span className="ml-2">{b.startsAt ? fmtDateTime(b.startsAt) : 'Now'} → {b.endsAt ? fmtDateTime(b.endsAt) : 'No end'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Status"
                  value={b.status}
                  onChange={(e) => changeStatus(b, e.target.value)}
                  className="rounded-full border border-ink-500/15 bg-white px-3 py-1.5 text-xs font-medium"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
                <button className="rounded-full bg-lake-50 px-3 py-1.5 text-xs font-medium text-lake-700" onClick={() => setEditing(b)}>Edit</button>
                <button className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600" onClick={() => setDeleting(b)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && <BannerForm banner={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      <Modal
        open={!!deleting}
        title="Delete banner?"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDeleting(null)}>Cancel</button>
            <button className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white" onClick={remove}>Delete</button>
          </>
        }
      >
        <p className="text-sm text-ink-700">"{deleting?.title}" will be removed from the carousel and its images deleted.</p>
      </Modal>
    </Page>
  );
}

function BannerForm({ banner, onClose, onSaved }) {
  const isNew = !banner._id;
  const [form, setForm] = useState({
    type: banner.type || 'new_homestay',
    title: banner.title || '',
    subtitle: banner.subtitle || '',
    buttonText: banner.buttonText || '',
    homestayId: banner.homestay?._id || '',
    couponId: banner.coupon?._id || '',
    offerDetails: banner.offerDetails || '',
    festivalName: banner.festivalName || '',
    externalUrl: banner.externalUrl || '',
    startsAt: toLocalInput(banner.startsAt),
    endsAt: toLocalInput(banner.endsAt),
    status: banner.status || 'draft',
  });
  const [image, setImage] = useState(null);
  const [mobileImage, setMobileImage] = useState(null);
  const [removeMobile, setRemoveMobile] = useState(false);
  const [homestays, setHomestays] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [previewMode, setPreviewMode] = useState('desktop');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listAllHomestays().then((res) => setHomestays(res.data)).catch(() => {});
    listCoupons().then((res) => setCoupons(res.data)).catch(() => {});
  }, []);

  const imageUrl = useMemo(() => (image ? URL.createObjectURL(image) : banner.image?.url), [image, banner.image]);
  const mobileUrl = useMemo(
    () => (mobileImage ? URL.createObjectURL(mobileImage) : removeMobile ? null : banner.mobileImage?.url),
    [mobileImage, removeMobile, banner.mobileImage]
  );
  useEffect(() => () => { if (image) URL.revokeObjectURL(imageUrl); }, [image, imageUrl]);

  const type = TYPES.find((t) => t.value === form.type);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const coupon = coupons.find((c) => c._id === form.couponId);
  const needsHomestay = ['new_homestay', 'homestay_offer'].includes(form.type);
  const allowsCoupon = ['homestay_offer', 'festival_offer', 'promo_code'].includes(form.type);

  const submit = async (e) => {
    e.preventDefault();
    if (isNew && !image) {
      setError('Choose a banner image.');
      return;
    }
    setSaving(true);
    setError('');
    const fd = new FormData();
    Object.entries({
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : '',
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : '',
    }).forEach(([k, v]) => fd.append(k, v));
    if (image) fd.append('image', image);
    if (mobileImage) fd.append('mobileImage', mobileImage);
    if (removeMobile && !mobileImage) fd.append('removeMobileImage', 'true');
    try {
      if (isNew) await createBanner(fd);
      else await updateBanner(banner._id, fd);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={isNew ? 'New banner' : 'Edit banner'} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form onSubmit={submit} className="flex flex-col gap-4" id="banner-form">
          <Field label="Banner type" hint={`Button goes to: ${type.goes}`}>
            <select className="input" value={form.type} onChange={set('type')}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Title"><input className="input" value={form.title} onChange={set('title')} required maxLength={160} placeholder="Celebrate Diwali Somewhere Beautiful!" /></Field>
          <Field label="Subtitle"><input className="input" value={form.subtitle} onChange={set('subtitle')} maxLength={300} placeholder="Book your getaway and enjoy ₹200 OFF." /></Field>
          <Field label="Button text" hint={`Leave empty for "${type.button}"`}><input className="input" value={form.buttonText} onChange={set('buttonText')} maxLength={60} /></Field>

          {needsHomestay && (
            <Field label="Homestay">
              <select className="input" value={form.homestayId} onChange={set('homestayId')} required>
                <option value="">Select a homestay…</option>
                {homestays.map((h) => <option key={h._id} value={h._id}>{h.title}{h.status !== 'active' ? ' (inactive)' : ''}</option>)}
              </select>
            </Field>
          )}
          {form.type === 'festival_offer' && (
            <Field label="Festival"><input className="input" value={form.festivalName} onChange={set('festivalName')} placeholder="Diwali" required /></Field>
          )}
          {['homestay_offer', 'festival_offer'].includes(form.type) && (
            <Field label="Offer details"><input className="input" value={form.offerDetails} onChange={set('offerDetails')} maxLength={200} placeholder="₹200 OFF on night stays" /></Field>
          )}
          {allowsCoupon && (
            <Field label={form.type === 'promo_code' ? 'Coupon to promote' : 'Linked coupon (optional)'}>
              <select className="input" value={form.couponId} onChange={set('couponId')} required={form.type === 'promo_code'}>
                <option value="">{form.type === 'promo_code' ? 'Select a coupon…' : 'No coupon'}</option>
                {coupons.map((c) => <option key={c._id} value={c._id}>{c.code}{!c.isActive ? ' (inactive)' : ''}</option>)}
              </select>
            </Field>
          )}
          {form.type === 'instagram' && (
            <Field label="Instagram link"><input className="input" value={form.externalUrl} onChange={set('externalUrl')} placeholder="https://instagram.com/phumsang" required /></Field>
          )}

          <Field label="Banner image (desktop)" hint="Wide image, about 1600×600. JPG, PNG or WebP up to 5 MB.">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} className="text-sm" />
          </Field>
          <Field label="Mobile image (optional)" hint="Tall image, about 800×1000. Uses the desktop image if empty.">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setMobileImage(e.target.files[0] || null); setRemoveMobile(false); }} className="text-sm" />
            {!isNew && banner.mobileImage && !mobileImage && (
              <label className="mt-1 flex items-center gap-2 text-xs text-ink-500">
                <input type="checkbox" checked={removeMobile} onChange={(e) => setRemoveMobile(e.target.checked)} /> Remove current mobile image
              </label>
            )}
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start (optional)"><input className="input" type="datetime-local" value={form.startsAt} onChange={set('startsAt')} /></Field>
            <Field label="End (optional)"><input className="input" type="datetime-local" value={form.endsAt} onChange={set('endsAt')} /></Field>
          </div>
          <Field label="Status">
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="draft">Draft — not shown</option>
              <option value="active">Active — shown when in schedule</option>
              <option value="inactive">Inactive — hidden</option>
            </select>
          </Field>
          {error && <Notice tone="red">{error}</Notice>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create banner' : 'Save changes'}</button>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          </div>
        </form>

        <div>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-ink-900">Preview</p>
            <FilterPills value={previewMode} onChange={setPreviewMode} options={['desktop', 'mobile']} />
          </div>
          <div className="mt-3 flex justify-center rounded-xl bg-sand-100 p-4">
            <BannerPreview
              banner={{ ...form, buttonText: form.buttonText || type.button }}
              imageUrl={imageUrl}
              mobileImageUrl={mobileUrl}
              mobile={previewMode === 'mobile'}
              couponCode={coupon && (form.type === 'promo_code' || form.type === 'festival_offer' || form.type === 'homestay_offer') ? coupon.code : null}
            />
          </div>
          <p className="mt-2 text-xs text-ink-500">This is how the slide appears on the homepage.</p>
        </div>
      </div>
    </Modal>
  );
}
