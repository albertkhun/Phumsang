import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import useHomestayWizard, { STEP_COUNT, STEP_LABELS } from './useHomestayWizard';
import Loader from '../../components/common/Loader';
import PhoneInput from '../../components/common/PhoneInput';
import { AMENITIES } from '../../constants/amenities';

// Powers both "Add New Homestay" (no :id in the route) and "Edit Homestay"
// (:id present) - same unified, responsive multi-step form either way.
export default function HomestayWizard() {
  const { id: homestayId } = useParams();
  const navigate = useNavigate();
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');

  const {
    homestay,
    loading,
    saving,
    error,
    success,
    step,
    stepErrors,
    form,
    updateField,
    toggleAmenity,
    coverImagePreview,
    hasCoverImage,
    setCoverImage,
    removeCoverImage,
    existingGalleryImages,
    newGalleryPreviews,
    galleryCount,
    addGalleryImages,
    removeNewGalleryImage,
    removeExistingGalleryImage,
    goNext,
    goPrev,
    goToStep,
    handleSubmit,
  } = useHomestayWizard(homestayId);

  // After a successful save, send the owner back to the homestay's detail
  // page so they can see the updated listing (guest-style view + Edit button).
  useEffect(() => {
    if (!success || !homestay?._id) return;
    const t = setTimeout(() => navigate(`/homestays/${homestay._id}`), 900);
    return () => clearTimeout(t);
  }, [success, homestay, navigate]);

  if (loading) return <Loader label="Loading your homestay..." />;

  if (homestayId && !homestay && !loading) {
    return (
      <div className="p-6 text-center">
        <p className="text-ink-700">{error || 'Homestay not found.'}</p>
        <Link to="/homestays" className="mt-3 inline-block text-sm font-semibold text-lake-700 hover:underline">
          &larr; Back to My Homestays
        </Link>
      </div>
    );
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocateError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateField('lat', position.coords.latitude.toFixed(6));
        updateField('lng', position.coords.longitude.toFixed(6));
        setLocating(false);
      },
      (err) => {
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Please enter coordinates manually.'
            : 'Could not detect your location. Please enter coordinates manually.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="px-4 py-6 pb-24 md:px-10 md:py-8 md:pb-8">
      <Link
        to={homestay ? `/homestays/${homestay._id}` : '/homestays'}
        className="text-sm font-medium text-lake-700 hover:underline"
      >
        &larr; {homestay ? 'Back to listing' : 'Back to My Homestays'}
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900 sm:text-3xl">
            {homestay ? 'Edit Homestay' : 'Add New Homestay'}
          </h1>
          <p className="mt-1 text-sm text-ink-500 sm:text-base">
            {homestay
              ? 'Walk through each step to update your listing.'
              : 'List your serene retreat on the waters of Loktak Lake.'}
          </p>
        </div>
      </div>

      <div className="card mt-6 p-5 sm:p-8">
        {/* ---------- Progress indicator ---------- */}
        <div className="w-full">
          <div className="flex items-center">
            {Array.from({ length: STEP_COUNT }, (_, i) => i + 1).map((s) => (
              <div key={s} className="flex flex-1 items-center last:flex-none">
                <button
                  type="button"
                  onClick={() => goToStep(s)}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition ${
                    s === step
                      ? 'bg-lake-600 text-white'
                      : s < step
                      ? 'bg-lake-100 text-lake-700'
                      : 'bg-ink-500/10 text-ink-500'
                  }`}
                >
                  {s < step ? '✓' : s}
                </button>
                {s !== STEP_COUNT && (
                  <div className={`mx-2 h-0.5 flex-1 rounded ${s < step ? 'bg-lake-500' : 'bg-ink-500/10'}`} />
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs font-medium uppercase tracking-wide text-lake-700">
            Step {step} of {STEP_COUNT} &middot; {STEP_LABELS[step - 1]}
          </p>
        </div>

        {/* ---------- Step content ---------- */}
        <div className="mt-8">
          {step === 1 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Basic Information</h2>
              <p className="mt-1 text-sm text-ink-500">Tell guests what makes your homestay special.</p>

              <label className="mb-1.5 mt-5 block text-sm font-medium text-ink-700">Homestay Name</label>
              <input
                className="input"
                placeholder="e.g., Sangai Floating Cottage"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
              />
              {stepErrors.title && <p className="mt-1 text-xs text-red-600">{stepErrors.title}</p>}

              <label className="mb-1.5 mt-4 block text-sm font-medium text-ink-700">Description</label>
              <textarea
                className="input min-h-[140px]"
                placeholder="Describe the unique experience, the view, and the hospitality..."
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
              />
              {stepErrors.description && (
                <p className="mt-1 text-xs text-red-600">{stepErrors.description}</p>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Location</h2>
              <p className="mt-1 text-sm text-ink-500">Where is your homestay located?</p>

              <label className="mb-1.5 mt-5 block text-sm font-medium text-ink-700">
                Address / Village
              </label>
              <input
                className="input"
                placeholder="e.g., Champu Khangpok, Loktak Lake"
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
              />
              {stepErrors.address && <p className="mt-1 text-xs text-red-600">{stepErrors.address}</p>}

              <div className="mb-1.5 mt-4 flex items-center justify-between">
                <label className="block text-sm font-medium text-ink-700">Exact Google Maps Pin</label>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-lake-700 hover:underline disabled:opacity-50"
                >
                  <LocateIcon className="h-3.5 w-3.5" />
                  {locating ? 'Detecting...' : 'Use my current location'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="any"
                  className="input"
                  placeholder="Latitude"
                  value={form.lat}
                  onChange={(e) => updateField('lat', e.target.value)}
                />
                <input
                  type="number"
                  step="any"
                  className="input"
                  placeholder="Longitude"
                  value={form.lng}
                  onChange={(e) => updateField('lng', e.target.value)}
                />
              </div>
              {locateError && <p className="mt-1 text-xs text-red-600">{locateError}</p>}
              {stepErrors.pin && <p className="mt-1 text-xs text-red-600">{stepErrors.pin}</p>}

              <p className="mt-2 text-xs text-ink-500">
                Tip: open Google Maps, drop a pin on your homestay, and copy the latitude/longitude from
                the share link.
              </p>

              <div className="mt-4 rounded-xl bg-lake-50 px-4 py-3 text-xs text-lake-700">
                Exact location is hidden from guests until booking confirmation.
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Capacity &amp; Pricing</h2>
              <p className="mt-1 text-sm text-ink-500">
                How many guests can you host, and at what price?
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-700">
                    Number of Rooms
                  </label>
                  <input
                    type="number"
                    min={1}
                    className="input"
                    value={form.rooms}
                    onChange={(e) => updateField('rooms', e.target.value)}
                  />
                  {stepErrors.rooms && <p className="mt-1 text-xs text-red-600">{stepErrors.rooms}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-700">Maximum Guests</label>
                  <input
                    type="number"
                    min={1}
                    className="input"
                    value={form.maxGuests}
                    onChange={(e) => updateField('maxGuests', e.target.value)}
                  />
                  {stepErrors.maxGuests && (
                    <p className="mt-1 text-xs text-red-600">{stepErrors.maxGuests}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-700">
                    Day Stay Price (&#8377; per person)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={form.dayPrice}
                    onChange={(e) => updateField('dayPrice', e.target.value)}
                  />
                  {stepErrors.dayPrice && (
                    <p className="mt-1 text-xs text-red-600">{stepErrors.dayPrice}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink-700">
                    Night Stay Price (&#8377; per person)
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={form.nightPrice}
                    onChange={(e) => updateField('nightPrice', e.target.value)}
                  />
                  {stepErrors.nightPrice && (
                    <p className="mt-1 text-xs text-red-600">{stepErrors.nightPrice}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Amenities</h2>
              <p className="mt-1 text-sm text-ink-500">Select everything you offer guests.</p>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {AMENITIES.map((amenity) => {
                  const checked = form.amenities.includes(amenity);
                  return (
                    <label
                      key={amenity}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                        checked
                          ? 'border-lake-600 bg-lake-50 text-lake-700'
                          : 'border-ink-500/15 text-ink-700 hover:border-lake-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-lake-600"
                        checked={checked}
                        onChange={() => toggleAmenity(amenity)}
                      />
                      {amenity}
                    </label>
                  );
                })}
              </div>
              {stepErrors.amenities && (
                <p className="mt-3 text-xs text-red-600">{stepErrors.amenities}</p>
              )}
            </div>
          )}

          {step === 5 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Additional Charges</h2>
              <p className="mt-1 text-sm text-ink-500">
                Optional add-on charges guests can opt into. Leave blank if not applicable.
              </p>

              <label className="mb-1.5 mt-5 block text-sm font-medium text-ink-700">
                Kitchen Usage Charge (&#8377;)
              </label>
              <input
                type="number"
                min={0}
                className="input"
                placeholder="Optional"
                value={form.kitchenCharge}
                onChange={(e) => updateField('kitchenCharge', e.target.value)}
              />

              <label className="mb-1.5 mt-4 block text-sm font-medium text-ink-700">
                Boat Pickup &amp; Drop Charge (&#8377;)
              </label>
              <input
                type="number"
                min={0}
                className="input"
                placeholder="Optional"
                value={form.boatPickupCharge}
                onChange={(e) => updateField('boatPickupCharge', e.target.value)}
              />
            </div>
          )}

          {step === 6 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Photos</h2>
              <p className="mt-1 text-sm text-ink-500">
                Great photos help guests picture their stay. Upload one cover photo and 5-20 gallery
                photos.
              </p>

              {/* Cover photo */}
              <div className="mt-5">
                <label className="mb-1.5 block text-sm font-medium text-ink-700">
                  Cover Photo (required)
                </label>
                {hasCoverImage ? (
                  <div className="group relative w-48 overflow-hidden rounded-xl border border-ink-500/10">
                    <img src={coverImagePreview} alt="Cover" className="h-32 w-full object-cover" />
                    <button
                      type="button"
                      onClick={removeCoverImage}
                      className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100"
                    >
                      &times;
                    </button>
                  </div>
                ) : (
                  <label className="flex w-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-lake-200 bg-lake-50/40 px-4 py-8 text-center text-xs text-ink-500 hover:border-lake-400">
                    <span className="font-semibold text-lake-700">Browse</span>
                    <span className="mt-1">1 cover photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setCoverImage(e.target.files?.[0])}
                    />
                  </label>
                )}
                {stepErrors.coverImage && (
                  <p className="mt-1 text-xs text-red-600">{stepErrors.coverImage}</p>
                )}
              </div>

              {/* Gallery photos */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-ink-700">Gallery Photos</label>
                  <span className="text-xs text-ink-500">{galleryCount} / 20 (min 5)</span>
                </div>

                <div className="mt-2 flex flex-wrap gap-3">
                  {existingGalleryImages.map((img) => (
                    <div
                      key={img.publicId}
                      className="group relative h-24 w-24 overflow-hidden rounded-lg"
                    >
                      <img src={img.url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeExistingGalleryImage(img.publicId)}
                        className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100"
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                  {newGalleryPreviews.map((url, i) => (
                    <div key={url} className="group relative h-24 w-24 overflow-hidden rounded-lg">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeNewGalleryImage(i)}
                        className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100"
                      >
                        &times;
                      </button>
                    </div>
                  ))}

                  {galleryCount < 20 && (
                    <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-lake-200 bg-lake-50/40 text-center text-[11px] text-lake-700 hover:border-lake-400">
                      <span className="font-semibold">+ Add</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => addGalleryImages(Array.from(e.target.files || []))}
                      />
                    </label>
                  )}
                </div>
                {stepErrors.gallery && <p className="mt-2 text-xs text-red-600">{stepErrors.gallery}</p>}
              </div>
            </div>
          )}

          {step === 7 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Contact Details</h2>
              <p className="mt-1 text-sm text-ink-500">How should confirmed guests reach you?</p>

              <label className="mb-1.5 mt-5 block text-sm font-medium text-ink-700">Owner Name</label>
              <input
                className="input"
                placeholder="e.g., Ibemhal Devi"
                value={form.contactName}
                onChange={(e) => updateField('contactName', e.target.value)}
              />
              {stepErrors.contactName && (
                <p className="mt-1 text-xs text-red-600">{stepErrors.contactName}</p>
              )}

              <label className="mb-1.5 mt-4 block text-sm font-medium text-ink-700">Contact Number</label>
              <PhoneInput value={form.contactPhone} onChange={(val) => updateField('contactPhone', val)} />
              {stepErrors.contactPhone && (
                <p className="mt-1 text-xs text-red-600">{stepErrors.contactPhone}</p>
              )}

              <div className="mt-4 rounded-xl bg-lake-50 px-4 py-3 text-xs text-lake-700">
                Contact details remain hidden until a booking is confirmed.
              </div>
            </div>
          )}

          {step === 8 && (
            <div>
              <h2 className="font-display text-lg font-bold text-ink-800">Review &amp; Create</h2>
              <p className="mt-1 text-sm text-ink-500">Double-check everything before you publish.</p>

              <ReviewSection title="Basic Information" onEdit={() => goToStep(1)}>
                <ReviewRow label="Name" value={form.title} />
                <ReviewRow label="Description" value={form.description} />
              </ReviewSection>

              <ReviewSection title="Location" onEdit={() => goToStep(2)}>
                <ReviewRow label="Address / Village" value={form.address} />
                <ReviewRow label="Map Pin" value={`${form.lat}, ${form.lng}`} />
              </ReviewSection>

              <ReviewSection title="Capacity & Pricing" onEdit={() => goToStep(3)}>
                <ReviewRow label="Rooms" value={form.rooms} />
                <ReviewRow label="Max Guests" value={form.maxGuests} />
                <ReviewRow label="Day Price" value={`₹${form.dayPrice} / person`} />
                <ReviewRow label="Night Price" value={`₹${form.nightPrice} / person`} />
              </ReviewSection>

              <ReviewSection title="Amenities" onEdit={() => goToStep(4)}>
                {form.amenities.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {form.amenities.map((a) => (
                      <span key={a} className="rounded-full bg-sand-100 px-3 py-1 text-xs text-ink-700">
                        {a}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-500">None selected</p>
                )}
              </ReviewSection>

              <ReviewSection title="Additional Charges" onEdit={() => goToStep(5)}>
                <ReviewRow
                  label="Kitchen Usage Charge"
                  value={form.kitchenCharge ? `₹${form.kitchenCharge}` : '—'}
                />
                <ReviewRow
                  label="Boat Pickup & Drop Charge"
                  value={form.boatPickupCharge ? `₹${form.boatPickupCharge}` : '—'}
                />
              </ReviewSection>

              <ReviewSection title="Photos" onEdit={() => goToStep(6)}>
                <div className="flex flex-wrap gap-2">
                  {coverImagePreview && (
                    <div className="relative h-16 w-16 overflow-hidden rounded-lg ring-2 ring-lake-500">
                      <img src={coverImagePreview} alt="Cover" className="h-full w-full object-cover" />
                    </div>
                  )}
                  {[...existingGalleryImages.map((img) => img.url), ...newGalleryPreviews].map(
                    (url, i) => (
                      <div key={i} className="h-16 w-16 overflow-hidden rounded-lg">
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </div>
                    )
                  )}
                </div>
              </ReviewSection>

              <ReviewSection title="Contact Details" onEdit={() => goToStep(7)}>
                <ReviewRow label="Owner Name" value={form.contactName} />
                <ReviewRow
                  label="Contact Number"
                  value={form.contactPhone ? `+91 ${form.contactPhone}` : ''}
                />
              </ReviewSection>
            </div>
          )}
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {success && <p className="mt-4 text-sm text-lake-700">{success}</p>}

        {/* ---------- Previous / Next / Create navigation ---------- */}
        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={goPrev}
            disabled={step === 1}
            className="btn-secondary disabled:opacity-40"
          >
            Previous
          </button>
          {step === STEP_COUNT ? (
            <button type="button" onClick={handleSubmit} disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : homestay ? 'Save Changes' : 'Create Homestay'}
            </button>
          ) : (
            <button type="button" onClick={goNext} className="btn-primary">
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewSection({ title, onEdit, children }) {
  return (
    <div className="mt-5 rounded-xl border border-ink-500/10 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
        <button type="button" onClick={onEdit} className="text-xs font-medium text-lake-700 hover:underline">
          Edit
        </button>
      </div>
      <div className="mt-2 space-y-1">{children}</div>
    </div>
  );
}

function ReviewRow({ label, value }) {
  return (
    <p className="text-sm text-ink-700">
      <span className="text-ink-500">{label}: </span>
      {value || '—'}
    </p>
  );
}

function LocateIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" {...props}>
      <circle cx="12" cy="12" r="3" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="8" />
    </svg>
  );
}