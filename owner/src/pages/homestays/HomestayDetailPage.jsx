import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import useOwnerHomestays from './useOwnerHomestays';
import Loader from '../../components/common/Loader';
import { getAmenityIcon } from '../../utils/amenityIcons';

const statusStyles = {
  active: 'bg-lake-50 text-lake-700',
  inactive: 'bg-sand-200 text-ink-700',
  pending_review: 'bg-accent-100 text-accent-600',
};

const statusLabel = {
  active: 'Active',
  inactive: 'Inactive',
  pending_review: 'Pending Review',
};

export default function HomestayDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { homestays, loading, error } = useOwnerHomestays();
  const [photoIndex, setPhotoIndex] = useState(0);

  if (loading) return <Loader label="Loading homestay..." />;
  if (error) return <p className="p-6 md:p-10 text-red-600">{error}</p>;

  const homestay = homestays.find((h) => h._id === id);

  if (!homestay) {
    return (
      <div className="p-6 text-center md:p-10">
        <p className="text-ink-700">
          This homestay doesn't exist, or doesn't belong to your account.
        </p>
        <Link to="/homestays" className="mt-3 inline-block text-sm font-semibold text-lake-700 hover:underline">
          &larr; Back to My Homestays
        </Link>
      </div>
    );
  }

  const gallery = homestay.images || [];
  const allPhotos = [homestay.coverImage, ...gallery].filter(Boolean);

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <button
        type="button"
        onClick={() => navigate('/homestays')}
        className="text-sm font-medium text-lake-700 hover:underline"
      >
        &larr; Back to My Homestays
      </button>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-ink-900 md:text-3xl">{homestay.title}</h1>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[homestay.status] || 'bg-sand-200 text-ink-700'}`}>
              {statusLabel[homestay.status] || homestay.status}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-ink-500">
            <PinIcon className="h-4 w-4 shrink-0" />
            {homestay.address}
          </p>
        </div>
        <Link
          to={`/homestays/${homestay._id}/edit`}
          className="btn-primary flex items-center justify-center gap-2"
        >
          <EditIcon className="h-4 w-4" />
          Edit Homestay
        </Link>
      </div>

      {/* Gallery: mobile carousel, desktop grid */}
      {allPhotos.length > 0 && (
        <>
          <div className="mt-6 sm:hidden">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl2 bg-sand-100">
              <img
                src={allPhotos[photoIndex]?.url}
                alt={`${homestay.title} photo ${photoIndex + 1}`}
                className="h-full w-full object-cover"
              />
              {allPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i === 0 ? allPhotos.length - 1 : i - 1))}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow"
                    aria-label="Previous photo"
                  >
                    &lsaquo;
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIndex((i) => (i === allPhotos.length - 1 ? 0 : i + 1))}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow"
                    aria-label="Next photo"
                  >
                    &rsaquo;
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-ink-900/70 px-2.5 py-0.5 text-xs text-white">
                    {photoIndex + 1} / {allPhotos.length}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 hidden gap-3 sm:grid sm:h-[380px] sm:grid-cols-[1.5fr_1fr_1fr] sm:grid-rows-2">
            <div className="col-start-1 row-span-2 overflow-hidden rounded-xl2 bg-sand-100">
              <img src={allPhotos[0]?.url} alt={homestay.title} className="h-full w-full object-cover" />
            </div>
            {allPhotos.slice(1, 5).map((img, i) => (
              <div key={img.publicId || i} className="overflow-hidden rounded-xl2 bg-sand-100">
                <img src={img.url} alt="" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        </>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          <section>
            <h2 className="font-display text-lg font-bold text-ink-900">About this homestay</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-700">
              {homestay.description}
            </p>
          </section>

          <section className="mt-8">
            <h2 className="font-display text-lg font-bold text-ink-900">Amenities</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(homestay.amenities || []).map((a) => (
                <div key={a} className="flex items-center gap-2 text-sm text-ink-700">
                  <span className="material-symbols-outlined text-lake-700" style={{ fontSize: 20 }}>
                    {getAmenityIcon(a)}
                  </span>
                  {a}
                </div>
              ))}
              {(!homestay.amenities || homestay.amenities.length === 0) && (
                <p className="text-sm text-ink-500">No amenities listed.</p>
              )}
            </div>
          </section>

          {(homestay.contactName || homestay.contactPhone) && (
            <section className="mt-8">
              <h2 className="font-display text-lg font-bold text-ink-900">Host Information</h2>
              <p className="mt-2 text-sm text-ink-700">{homestay.contactName}</p>
              {homestay.contactPhone && (
                <p className="text-sm text-ink-500">+91 {homestay.contactPhone}</p>
              )}
            </section>
          )}
        </div>

        <aside className="card h-fit p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-ink-500">Day Stay</span>
            <span className="font-display text-lg font-bold text-ink-900">₹{homestay.dayPrice}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-sm text-ink-500">Night Stay</span>
            <span className="font-display text-lg font-bold text-ink-900">₹{homestay.nightPrice}</span>
          </div>

          <div className="mt-4 space-y-2 border-t border-ink-500/10 pt-4 text-sm">
            <div className="flex justify-between text-ink-700">
              <span>Rooms</span>
              <span className="font-medium">{homestay.rooms}</span>
            </div>
            <div className="flex justify-between text-ink-700">
              <span>Max guests</span>
              <span className="font-medium">{homestay.maxGuests}</span>
            </div>
            {homestay.kitchenCharge > 0 && (
              <div className="flex justify-between text-ink-700">
                <span>Kitchen use charge</span>
                <span className="font-medium">₹{homestay.kitchenCharge}</span>
              </div>
            )}
            {homestay.boatPickupCharge > 0 && (
              <div className="flex justify-between text-ink-700">
                <span>Boat pickup charge</span>
                <span className="font-medium">₹{homestay.boatPickupCharge}</span>
              </div>
            )}
          </div>

          <Link
            to={`/homestays/${homestay._id}/edit`}
            className="btn-primary mt-5 flex w-full items-center justify-center gap-2"
          >
            <EditIcon className="h-4 w-4" />
            Edit Homestay
          </Link>
        </aside>
      </div>
    </div>
  );
}

function PinIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11Z" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}
function EditIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <path d="M12 20h9" strokeLinecap="round" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
