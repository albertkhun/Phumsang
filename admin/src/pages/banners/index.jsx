import { useCallback, useEffect, useMemo, useState } from 'react';
import { listBanners, createBanner, updateBanner, setBannerStatus, reorderBanners, deleteBanner, listHomestayOptions, listCoupons } from '../../api/adminApi';
import { Page, Status, Modal, KeepWhileClosing, Field, Notice, Choice, toast, useAsk, useDirty } from '../../components/ui';
import EmptyState from '../../components/common/EmptyState';
import Icon from '../../components/common/Icon';
import BannerPreview from './BannerPreview';
import { fmtDateTime, toLocalInput } from '../../utils/format';
import { CardSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';

const TYPES = [
  { value: 'new_homestay', label: 'New homestay', goes: 'Linked homestay', button: 'Explore Homestay' },
  { value: 'homestay_offer', label: 'Homestay offer', goes: 'Linked homestay', button: 'Book Now' },
  { value: 'festival_offer', label: 'Festival offer', goes: 'Explore page', button: 'Explore Offers' },
  { value: 'promo_code', label: 'Promo code', goes: 'Explore page + copy code', button: 'Copy Code' },
  { value: 'instagram', label: 'Instagram', goes: 'Instagram link', button: 'Follow on Instagram' },
  { value: 'apply_partner', label: 'Apply as partner', goes: '/become-partner', button: 'Apply as Partner' },
];
const typeLabel = (t) => (TYPES.find((x) => x.value === t) || {}).label || t;
const liveTone = { live: 'ok', scheduled: 'ink', expired: 'mute', draft: 'mute', inactive: 'mute' };
const capital = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const scheduleOf = (b) =>
  [b.startsAt && `From ${fmtDateTime(b.startsAt)}`, b.endsAt && `${b.startsAt ? 'until' : 'Until'} ${fmtDateTime(b.endsAt)}`].filter(Boolean).join(' ') || 'No end date';

export default function Banners() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const ask = useAsk();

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
      toast(err.message, { error: true });
      load();
    }
  };

  const changeStatus = async (b, status) => {
    try {
      await setBannerStatus(b._id, status);
      load();
    } catch (err) {
      toast(err.message, { error: true });
    }
  };

  const remove = async (b) => {
    const sure = await ask({
      title: 'Delete banner?',
      body: `“${b.title}” leaves the homepage and its images are deleted. This can't be undone.`,
      action: 'Delete banner',
    });
    if (!sure) return;
    try {
      await deleteBanner(b._id);
      toast('Banner deleted');
      load();
    } catch (err) {
      toast(err.message, { error: true });
    }
  };

  return (
    <Page
      title="Banners"
      subtitle="The homepage slideshow, in this order. Active banners show during their dates, 3 seconds each."
      actions={<button type="button" className="btn-primary" onClick={() => setEditing({})}>New banner</button>}
    >
      {error && <div className="mb-4"><Notice tone="bad">{error}</Notice></div>}
      {loading && rows.length === 0 && <CardSkeleton rows={3} />}
      {!loading && rows.length === 0 && <div className="card"><EmptyState title="No banners yet" subtitle="The homepage shows its standard picture until a banner is live." /></div>}
      {rows.length > 0 && (
        <ol className="card divide-y divide-line">
          {rows.map((b, i) => (
            <li key={b._id} className="flex flex-wrap items-center gap-3 p-4 max-md:gap-x-1 md:flex-nowrap md:px-5">
              <div className="flex shrink-0 max-md:order-1 max-md:-ml-2 max-md:mr-auto md:flex-col">
                <button type="button" aria-label={`Move ${b.title} up`} disabled={i === 0} onClick={() => move(i, -1)} className="btn-icon md:!h-7">
                  <Icon name="expand_more" className="rotate-180" />
                </button>
                <button type="button" aria-label={`Move ${b.title} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="btn-icon md:!h-7">
                  <Icon name="expand_more" />
                </button>
              </div>
              <div className="flex min-w-0 items-start gap-3 max-md:w-full md:flex-1 md:items-center">
                {b.image?.url ? (
                  <img src={cldUrl(b.image.url, 240)} loading="lazy" decoding="async" alt="" className="h-14 w-24 shrink-0 rounded object-cover" />
                ) : (
                  <span className="h-14 w-24 shrink-0 rounded bg-wash-200" />
                )}
                <div className="min-w-0">
                  <p className="font-medium text-ink-900">{b.title}</p>
                  <p className="text-ink-700">{[typeLabel(b.type), b.homestay?.title, b.coupon?.code].filter(Boolean).join(', ')}</p>
                  <p className="sub mt-1"><Status tone={liveTone[b.liveState]}>{capital(b.liveState)}</Status> {scheduleOf(b)}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 max-md:order-2">
                <select aria-label={`Status of ${b.title}`} value={b.status} onChange={(e) => changeStatus(b, e.target.value)} className="input !w-auto">
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
                <button type="button" className="btn-secondary" onClick={() => setEditing(b)}>Edit</button>
                <button type="button" className="btn-icon hover:text-bad" aria-label={`Delete ${b.title}`} onClick={() => remove(b)}>
                  <Icon name="delete" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <KeepWhileClosing>
        {editing && (
          <BannerForm
            banner={editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              toast(editing._id ? 'Banner saved' : 'Banner created');
              load();
            }}
          />
        )}
      </KeepWhileClosing>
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
  const dirty = useDirty({ form, image: image?.name, mobileImage: mobileImage?.name, removeMobile });
  const [homestays, setHomestays] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [previewMode, setPreviewMode] = useState('desktop');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listHomestayOptions().then((res) => setHomestays(res.data)).catch(() => {});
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
    <Modal
      open
      title={isNew ? 'New banner' : 'Edit banner'}
      onClose={onClose}
      wide
      dirty={dirty}
      busy={saving}
      error={error}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="banner-form" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create banner' : 'Save changes'}</button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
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
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} className="block w-full rounded text-sm text-ink-700 file:mr-3 file:h-11 file:cursor-pointer file:rounded file:border file:border-solid file:border-ink-300 file:bg-white file:px-3.5 file:font-medium file:text-ink-900 md:file:h-9" />
          </Field>
          <Field label="Mobile image (optional)" hint="Tall image, about 800×1000. Uses the desktop image if empty.">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setMobileImage(e.target.files[0] || null); setRemoveMobile(false); }} className="block w-full rounded text-sm text-ink-700 file:mr-3 file:h-11 file:cursor-pointer file:rounded file:border file:border-solid file:border-ink-300 file:bg-white file:px-3.5 file:font-medium file:text-ink-900 md:file:h-9" />
            {!isNew && banner.mobileImage && !mobileImage && (
              <label className="mt-2 flex items-center gap-2 text-ink-700">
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
              <option value="draft">Draft (not shown)</option>
              <option value="active">Active (shown during its dates)</option>
              <option value="inactive">Inactive (hidden)</option>
            </select>
          </Field>
        </form>

        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-ink-900">On the homepage</p>
            <Choice label="Preview size" value={previewMode} onChange={setPreviewMode} options={['desktop', 'mobile']} />
          </div>
          <div className="mt-3 flex justify-center">
            <BannerPreview
              banner={{ ...form, buttonText: form.buttonText || type.button }}
              imageUrl={imageUrl}
              mobileImageUrl={mobileUrl}
              mobile={previewMode === 'mobile'}
              couponCode={coupon && (form.type === 'promo_code' || form.type === 'festival_offer' || form.type === 'homestay_offer') ? coupon.code : null}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
