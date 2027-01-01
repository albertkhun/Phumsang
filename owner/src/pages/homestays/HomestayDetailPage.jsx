import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicListingUrl, inr } from '../../utils/format';
import useOwnerHomestays from './useOwnerHomestays';
import PageHeader, { BackLink } from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import LocationMap from '../../components/common/LocationMap';
import Status from '../../components/common/Status';
import SlotDot from '../../components/common/SlotDot';
import { getAmenityIcon } from '../../utils/amenityIcons';
import { homestayStatusTone, homestayStatusLabel } from './HomestaysList';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';
import { dayHours, nightHours } from '../../utils/stayTimes';

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-ink-700">{label}</dt>
      <dd className="text-sm text-ink-900">{children}</dd>
    </div>
  );
}

export default function HomestayDetailPage() {
  const { id } = useParams();
  const { homestays, loading, error } = useOwnerHomestays();
  const [photoIndex, setPhotoIndex] = useState(0);

  if (loading) return <div className="page"><PageSkeleton /></div>;
  if (error) return <p className="page text-sm text-red-600">{error}</p>;

  const homestay = homestays.find((h) => h._id === id);

  if (!homestay) {
    return (
      <div className="page">
        <BackLink to="/homestays">My homestay</BackLink>
        <p className="mt-4 text-sm text-ink-700">This homestay doesn't exist, or doesn't belong to your account.</p>
      </div>
    );
  }

  const gallery = homestay.images || [];
  const allPhotos = [homestay.coverImage, ...gallery].filter(Boolean);

  return (
    <div className="page">
      <PageHeader
        back={{ to: '/homestays', label: 'My homestay' }}
        title={homestay.title}
        aside={<Status tone={homestayStatusTone[homestay.status]}>{homestayStatusLabel[homestay.status] || homestay.status}</Status>}
        description={
          <span className="flex items-center gap-1">
            <Icon name="location_on" size={16} />
            {homestay.address}
          </span>
        }
        actions={
          <>
            <a href={publicListingUrl(homestay)} target="_blank" rel="noreferrer" className="btn-secondary">
              <Icon name="open_in_new" />
              View public listing
            </a>
            <Link to={`/homestays/${homestay._id}/edit`} className="btn-primary">
              <Icon name="edit" />
              Edit homestay
            </Link>
          </>
        }
      />

      {allPhotos.length > 0 && (
        <>
          <div className="mt-6 sm:hidden">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-sand-100">
              <img
                src={cldUrl(allPhotos[photoIndex]?.url, 800)}
                alt={`${homestay.title} photo ${photoIndex + 1}`}
                className="h-full w-full object-cover"
              />
              {allPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i === 0 ? allPhotos.length - 1 : i - 1))}
                    className="tap absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-white/90 text-ink-900 shadow-soft"
                    aria-label="Previous photo"
                  >
                    <Icon name="chevron_left" size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i === allPhotos.length - 1 ? 0 : i + 1))}
                    className="tap absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-white/90 text-ink-900 shadow-soft"
                    aria-label="Next photo"
                  >
                    <Icon name="chevron_right" size={20} />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-md bg-ink-900/70 px-2 py-0.5 font-mono text-xs text-white">
                    {photoIndex + 1}/{allPhotos.length}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 hidden h-96 gap-2 overflow-hidden rounded-xl sm:grid sm:grid-cols-[3fr_2fr_2fr] sm:grid-rows-2">
            <div className="col-start-1 row-span-2 overflow-hidden bg-sand-100">
              <img src={cldUrl(allPhotos[0]?.url, 1200)} alt={homestay.title} className="h-full w-full object-cover" />
            </div>
            {allPhotos.slice(1, 5).map((img, i) => (
              <div key={img.publicId || i} className="overflow-hidden bg-sand-100">
                <img src={cldUrl(img.url, 500)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        </>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <section>
            <h2 className="text-base font-medium text-ink-900">About this homestay</h2>
            <p className="mt-2 max-w-prose whitespace-pre-line text-sm leading-6 text-ink-700">{homestay.description}</p>
          </section>

          <section className="mt-8 border-t border-line pt-8">
            <h2 className="text-base font-medium text-ink-900">Amenities</h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              {(homestay.amenities || []).map((a) => (
                <li key={a} className="flex items-center gap-2.5 text-sm text-ink-700">
                  <Icon name={getAmenityIcon(a)} className="text-ink-500" />
                  {a}
                </li>
              ))}
              {(!homestay.amenities || homestay.amenities.length === 0) && (
                <li className="text-sm text-ink-500">No amenities listed</li>
              )}
            </ul>
          </section>

          <section className="mt-8 border-t border-line pt-8">
            <h2 className="text-base font-medium text-ink-900">Location</h2>
            <p className="mt-1 text-sm text-ink-500">Your public listing shows guests this exact pin.</p>
            <div className="mt-4">
              <LocationMap lat={homestay.location?.lat} lng={homestay.location?.lng} title={homestay.title} />
            </div>
          </section>

          {(homestay.contactName || homestay.contactPhone) && (
            <section className="mt-8 border-t border-line pt-8">
              <h2 className="text-base font-medium text-ink-900">Host contact</h2>
              <p className="mt-2 text-sm text-ink-900">{homestay.contactName}</p>
              {homestay.contactPhone && <p className="mt-0.5 font-mono text-sm text-ink-500">+91 {homestay.contactPhone}</p>}
            </section>
          )}
        </div>

        <aside className="card h-fit p-5">
          <h2 className="text-base font-medium text-ink-900">Prices</h2>
          <p className="mt-1 text-xs text-ink-500">Per person, per slot</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-sand-100 p-3">
              <p className="flex items-center gap-1.5 text-xs text-ink-500">
                <SlotDot day="booked" label="Day slot" /> Day
              </p>
              <p className="mt-2 text-xl font-medium leading-none text-ink-900">{inr(homestay.dayPrice)}</p>
            </div>
            <div className="rounded-lg bg-sand-100 p-3">
              <p className="flex items-center gap-1.5 text-xs text-ink-500">
                <SlotDot night="booked" label="Night slot" /> Night
              </p>
              <p className="mt-2 text-xl font-medium leading-none text-ink-900">{inr(homestay.nightPrice)}</p>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-line border-t border-line">
            <Row label="Rooms">{homestay.rooms}</Row>
            <Row label="Max guests">{homestay.maxGuests}</Row>
            {homestay.kitchenCharge > 0 && <Row label="Kitchen use charge">{inr(homestay.kitchenCharge)}</Row>}
            {homestay.boatPickupCharge > 0 && <Row label="Boat pickup charge">{inr(homestay.boatPickupCharge)}</Row>}
          </dl>

          <Link to="/pricing" className="btn-secondary mt-4 w-full">
            Change prices
          </Link>

          {homestay.stayTimes && (
            <div className="mt-6 border-t border-line pt-5">
              <h2 className="text-base font-medium text-ink-900">Check-in and check-out</h2>
              <p className="mt-1 text-xs text-ink-500">Guests see these before they book.</p>
              <dl className="mt-3 divide-y divide-line">
                <Row label="Day">{dayHours(homestay.stayTimes)}</Row>
                <Row label="Night">{nightHours(homestay.stayTimes)}</Row>
              </dl>
              <Link to={`/homestays/${homestay._id}/edit?step=3`} className="btn-secondary mt-4 w-full">
                Change times
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
