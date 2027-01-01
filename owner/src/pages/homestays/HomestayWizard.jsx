import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useHomestayWizard, { STEP_COUNT, STEP_LABELS } from './useHomestayWizard';
import PhoneInput from '../../components/common/PhoneInput';
import TimePicker from '../../components/common/TimePicker';
import PageHeader, { BackLink } from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import LocationPicker from '../../components/common/LocationPicker';
import { AMENITIES } from '../../constants/amenities';
import { getAmenityIcon } from '../../utils/amenityIcons';
import { inr } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';
import { cldUrl } from '../../utils/image';
import { dayHours, nightHours, overlapWarning } from '../../utils/stayTimes';

function FieldError({ children }) {
  if (!children) return null;
  return <p className="mt-2 text-xs text-red-600">{children}</p>;
}

function StepHeading({ title, description }) {
  return (
    <div>
      <h2 className="text-lg font-medium text-ink-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
    </div>
  );
}

const STAY_TIMES = [
  { title: 'Day stay', hint: 'Same day', checkIn: 'dayCheckIn', checkOut: 'dayCheckOut' },
  { title: 'Night stay', hint: 'Check-out is the next day', checkIn: 'nightCheckIn', checkOut: 'nightCheckOut', checkOutLabel: 'Check-out (next day)' },
];

function TimeField({ name, stay, label, form, errors, onChange }) {
  return (
    <div>
      <label className="field-label" htmlFor={`hw-${name}`}>{label}</label>
      <TimePicker id={`hw-${name}`} label={`${stay} ${label.toLowerCase()}`} value={form[name]} onChange={(time) => onChange(name, time)} />
      <FieldError>{errors[name]}</FieldError>
    </div>
  );
}

function RemoveButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="tap absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-white/90 text-ink-900 shadow-soft transition-colors hover:bg-white"
    >
      <Icon name="close" size={16} />
    </button>
  );
}

// Photo changes wait for Save; until then they can be taken back.
function UndoNote({ text, action, onUndo }) {
  return (
    <p className="mt-2 text-xs text-ink-500">
      {text}{' '}
      <button type="button" onClick={onUndo} className="font-medium text-lake-800 hover:underline">
        {action}
      </button>
    </p>
  );
}

// Powers both "Add homestay" (no :id in the route) and "Edit homestay"
// (:id present) - same responsive multi-step form either way.
export default function HomestayWizard() {
  const { id: homestayId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Editing can open on one step (?step=3); a new homestay starts at the first.
  const asked = Number(params.get('step'));
  const firstStep = homestayId && Number.isInteger(asked) && asked >= 1 && asked <= STEP_COUNT ? asked : 1;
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
    coverChanged,
    setCoverImage,
    removeCoverImage,
    restoreCoverImage,
    existingGalleryImages,
    removedGalleryCount,
    restoreGalleryImages,
    newGalleryPreviews,
    galleryCount,
    addGalleryImages,
    removeNewGalleryImage,
    removeExistingGalleryImage,
    goNext,
    goPrev,
    goToStep,
    handleSubmit,
  } = useHomestayWizard(homestayId, firstStep);

  // After a successful save, send the owner back to the homestay's detail
  // page so they can see the updated listing.
  useEffect(() => {
    if (!success || !homestay?._id) return;
    const t = setTimeout(() => navigate(`/homestays/${homestay._id}`), 900);
    return () => clearTimeout(t);
  }, [success, homestay, navigate]);

  if (loading) return <div className="page"><PageSkeleton /></div>;

  if (homestayId && !homestay && !loading) {
    return (
      <div className="page">
        <BackLink to="/homestays">My homestay</BackLink>
        <p className="mt-4 text-sm text-ink-700">{error || 'Homestay not found.'}</p>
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
    <div className="page">
      <PageHeader
        back={homestay ? { to: `/homestays/${homestay._id}`, label: homestay.title } : { to: '/homestays', label: 'My homestay' }}
        title={homestay ? 'Edit homestay' : 'Add homestay'}
        description={
          homestay
            ? 'Go through each step to update your listing'
            : 'Eight short steps. You can edit any of it later.'
        }
      />

      <div className="card mt-6 max-w-3xl p-5 md:p-8">
        {/* Progress */}
        <div>
          <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${STEP_COUNT}, minmax(0, 1fr))` }}>
            {Array.from({ length: STEP_COUNT }, (_, i) => i + 1).map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => goToStep(s)}
                  aria-label={`Step ${s}: ${STEP_LABELS[s - 1]}`}
                  aria-current={s === step ? 'step' : undefined}
                  className="group tap block w-full py-2"
                >
                  <span
                    className={`block h-1 rounded-full transition-colors ${
                      s <= step ? 'bg-lake-800' : 'bg-sand-300 group-hover:bg-ink-300'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-1 text-sm text-ink-500">
            <span className="font-mono">
              {step}/{STEP_COUNT}
            </span>{' '}
            · {STEP_LABELS[step - 1]}
          </p>
        </div>

        <div className="mt-8">
          {step === 1 && (
            <div>
              <StepHeading title="Basic information" description="The name and description guests see first" />

              <label className="field-label mt-6" htmlFor="hw-title">Homestay name</label>
              <input
                id="hw-title"
                className="input"
                placeholder="e.g. Sangai Floating Cottage"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
              />
              <FieldError>{stepErrors.title}</FieldError>

              <label className="field-label mt-5" htmlFor="hw-description">Description</label>
              <textarea
                id="hw-description"
                className="input h-auto min-h-36 py-2 leading-6"
                placeholder="The view, the rooms, the food, how guests reach you"
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
              />
              <FieldError>{stepErrors.description}</FieldError>
            </div>
          )}

          {step === 2 && (
            <div>
              <StepHeading title="Location" description="Where guests will find your homestay" />

              <label className="field-label mt-6" htmlFor="hw-address">Address or village</label>
              <input
                id="hw-address"
                className="input"
                placeholder="e.g. Champu Khangpok, Loktak Lake"
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
              />
              <FieldError>{stepErrors.address}</FieldError>

              <div className="mb-2 mt-5 flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-ink-700">Map pin</span>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locating}
                  className="tap inline-flex items-center gap-1.5 text-sm font-medium text-lake-800 hover:underline disabled:opacity-50"
                >
                  <Icon name="my_location" size={16} />
                  {locating ? 'Detecting' : 'Use my current location'}
                </button>
              </div>
              <LocationPicker
                lat={form.lat}
                lng={form.lng}
                onChange={(lat, lng) => {
                  updateField('lat', lat);
                  updateField('lng', lng);
                }}
              />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="any"
                  className="input font-mono"
                  placeholder="Latitude"
                  aria-label="Latitude"
                  value={form.lat}
                  onChange={(e) => updateField('lat', e.target.value)}
                />
                <input
                  type="number"
                  step="any"
                  className="input font-mono"
                  placeholder="Longitude"
                  aria-label="Longitude"
                  value={form.lng}
                  onChange={(e) => updateField('lng', e.target.value)}
                />
              </div>
              <FieldError>{locateError}</FieldError>
              <FieldError>{stepErrors.pin}</FieldError>

              <p className="mt-2 text-xs leading-5 text-ink-500">
                Or type the latitude and longitude yourself.
              </p>

              <p className="mt-4 flex items-center gap-2 rounded-lg bg-sand-100 px-3 py-2 text-sm text-ink-700">
                <Icon name="visibility" size={16} className="text-ink-500" />
                Guests see this exact location on your public listing
              </p>
            </div>
          )}

          {step === 3 && (
            <div>
              <StepHeading title="Capacity, prices and times" description="Guests pay per person for each day or night slot" />

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div>
                  <label className="field-label" htmlFor="hw-rooms">Rooms</label>
                  <input
                    id="hw-rooms"
                    type="number"
                    min={1}
                    className="input"
                    value={form.rooms}
                    onChange={(e) => updateField('rooms', e.target.value)}
                  />
                  <FieldError>{stepErrors.rooms}</FieldError>
                </div>
                <div>
                  <label className="field-label" htmlFor="hw-guests">Maximum guests</label>
                  <input
                    id="hw-guests"
                    type="number"
                    min={1}
                    className="input"
                    value={form.maxGuests}
                    onChange={(e) => updateField('maxGuests', e.target.value)}
                  />
                  <FieldError>{stepErrors.maxGuests}</FieldError>
                </div>
                <div>
                  <label className="field-label" htmlFor="hw-day">Day price (₹ per person)</label>
                  <input
                    id="hw-day"
                    type="number"
                    min={0}
                    className="input"
                    value={form.dayPrice}
                    onChange={(e) => updateField('dayPrice', e.target.value)}
                  />
                  <FieldError>{stepErrors.dayPrice}</FieldError>
                </div>
                <div>
                  <label className="field-label" htmlFor="hw-night">Night price (₹ per person)</label>
                  <input
                    id="hw-night"
                    type="number"
                    min={0}
                    className="input"
                    value={form.nightPrice}
                    onChange={(e) => updateField('nightPrice', e.target.value)}
                  />
                  <FieldError>{stepErrors.nightPrice}</FieldError>
                </div>
              </div>

              <h3 className="mt-8 border-t border-line pt-6 text-base font-medium text-ink-900">Check-in and check-out times</h3>
              <p className="mt-1 text-sm text-ink-500">
                Guests see these before they book. Online booking closes one hour before check-in.
                {homestay && ' Bookings already made keep their times.'}
              </p>
              {STAY_TIMES.map(({ title, hint, checkIn, checkOut, checkOutLabel = 'Check-out' }) => (
                <fieldset key={title} className="mt-5">
                  <legend className="text-sm font-medium text-ink-900">
                    {title} <span className="font-normal text-ink-500">· {hint}</span>
                  </legend>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TimeField name={checkIn} stay={title} label="Check-in" form={form} errors={stepErrors} onChange={updateField} />
                    <TimeField name={checkOut} stay={title} label={checkOutLabel} form={form} errors={stepErrors} onChange={updateField} />
                  </div>
                </fieldset>
              ))}
              {overlapWarning(form) && (
                <p className="mt-4 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">{overlapWarning(form)}</p>
              )}
            </div>
          )}

          {step === 4 && (
            <div>
              <StepHeading title="Amenities" description="Select everything you offer guests" />

              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {AMENITIES.map((amenity) => {
                  const checked = form.amenities.includes(amenity);
                  return (
                    <label
                      key={amenity}
                      className={`flex h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-sm transition-colors ${
                        checked ? 'border-lake-800 bg-lake-50 text-ink-900' : 'border-field text-ink-700 hover:bg-sand-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggleAmenity(amenity)}
                      />
                      <Icon name={getAmenityIcon(amenity)} className={checked ? 'text-lake-800' : 'text-ink-500'} />
                      <span className="flex-1 truncate">{amenity}</span>
                      {checked && <Icon name="check" size={16} className="text-lake-800" />}
                    </label>
                  );
                })}
              </div>
              <FieldError>{stepErrors.amenities}</FieldError>
            </div>
          )}

          {step === 5 && (
            <div>
              <StepHeading
                title="Additional charges"
                description="Optional extras guests pay at the homestay. Leave blank if you don't charge for them."
              />

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="field-label" htmlFor="hw-kitchen">Kitchen use (₹)</label>
                  <input
                    id="hw-kitchen"
                    type="number"
                    min={0}
                    className="input"
                    placeholder="Optional"
                    value={form.kitchenCharge}
                    onChange={(e) => updateField('kitchenCharge', e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="hw-boat">Boat pickup and drop (₹)</label>
                  <input
                    id="hw-boat"
                    type="number"
                    min={0}
                    className="input"
                    placeholder="Optional"
                    value={form.boatPickupCharge}
                    onChange={(e) => updateField('boatPickupCharge', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 6 && (
            <div>
              <StepHeading title="Photos" description="One cover photo and 1 to 20 gallery photos" />

              <div className="mt-6">
                <span className="field-label">Cover photo</span>
                {hasCoverImage ? (
                  <div className="w-56">
                    <div className="relative overflow-hidden rounded-lg border border-line">
                      <img src={coverImagePreview} alt="Cover" className="aspect-[4/3] w-full object-cover" />
                      <RemoveButton onClick={removeCoverImage} label="Remove cover photo" />
                    </div>
                    <label className="btn-secondary relative mt-2 w-full cursor-pointer focus-within:ring-2 focus-within:ring-lake-800">
                      <Icon name="add_photo_alternate" size={18} />
                      Change cover photo
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          setCoverImage(e.target.files?.[0]);
                          e.target.value = ''; // so the same file can be picked again
                        }}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="flex aspect-[4/3] w-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-field text-sm text-ink-500 transition-colors hover:bg-sand-50">
                    <Icon name="add_photo_alternate" size={24} />
                    <span className="font-medium text-lake-800">Choose cover photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setCoverImage(e.target.files?.[0])}
                    />
                  </label>
                )}
                {coverChanged && (
                  <UndoNote
                    text={hasCoverImage ? 'The new cover is used once you save.' : 'Choose a new cover photo, then save.'}
                    action="Keep the old one"
                    onUndo={restoreCoverImage}
                  />
                )}
                <FieldError>{stepErrors.coverImage}</FieldError>
              </div>

              <div className="mt-8">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-ink-700">Gallery</span>
                  <span className="meta">{galleryCount} of 20 · at least 1</span>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {existingGalleryImages.map((img) => (
                    <div key={img.publicId} className="relative aspect-square overflow-hidden rounded-lg">
                      <img src={cldUrl(img.url, 400)} loading="lazy" decoding="async" alt="" className="h-full w-full object-cover" />
                      <RemoveButton onClick={() => removeExistingGalleryImage(img.publicId)} label="Remove photo" />
                    </div>
                  ))}
                  {newGalleryPreviews.map((url, i) => (
                    <div key={url} className="relative aspect-square overflow-hidden rounded-lg">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <RemoveButton onClick={() => removeNewGalleryImage(i)} label="Remove photo" />
                    </div>
                  ))}

                  {galleryCount < 20 && (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-field text-xs text-ink-500 transition-colors hover:bg-sand-50">
                      <Icon name="add" size={20} />
                      Add photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          addGalleryImages(Array.from(e.target.files || []));
                          e.target.value = ''; // so the same file can be picked again
                        }}
                      />
                    </label>
                  )}
                </div>
                {removedGalleryCount > 0 && (
                  <UndoNote
                    text={`${removedGalleryCount} ${removedGalleryCount === 1 ? 'photo is' : 'photos are'} removed once you save.`}
                    action="Undo"
                    onUndo={restoreGalleryImages}
                  />
                )}
                <FieldError>{stepErrors.gallery}</FieldError>
              </div>
            </div>
          )}

          {step === 7 && (
            <div>
              <StepHeading title="Contact details" description="How confirmed guests reach you" />

              <label className="field-label mt-6" htmlFor="hw-contact-name">Owner name</label>
              <input
                id="hw-contact-name"
                className="input"
                placeholder="Your full name"
                value={form.contactName}
                onChange={(e) => updateField('contactName', e.target.value)}
              />
              <FieldError>{stepErrors.contactName}</FieldError>

              <label className="field-label mt-5" htmlFor="hw-contact-phone">Contact number</label>
              <PhoneInput id="hw-contact-phone" value={form.contactPhone} onChange={(val) => updateField('contactPhone', val)} />
              <FieldError>{stepErrors.contactPhone}</FieldError>

              <p className="mt-4 flex items-center gap-2 rounded-lg bg-sand-100 px-3 py-2 text-sm text-ink-700">
                <Icon name="lock" size={16} className="text-ink-500" />
                Guests see your contact details only after their booking is confirmed
              </p>
            </div>
          )}

          {step === 8 && (
            <div>
              <StepHeading title="Review" description="Check everything before you save" />

              <div className="mt-6 divide-y divide-line rounded-lg border border-line">
                <ReviewSection title="Basic information" onEdit={() => goToStep(1)}>
                  <ReviewRow label="Name" value={form.title} />
                  <ReviewRow label="Description" value={form.description} />
                </ReviewSection>

                <ReviewSection title="Location" onEdit={() => goToStep(2)}>
                  <ReviewRow label="Address" value={form.address} />
                  <ReviewRow label="Map pin" value={form.lat || form.lng ? <span className="font-mono">{`${form.lat}, ${form.lng}`}</span> : ''} />
                </ReviewSection>

                <ReviewSection title="Capacity, prices and times" onEdit={() => goToStep(3)}>
                  <ReviewRow label="Rooms" value={form.rooms} />
                  <ReviewRow label="Max guests" value={form.maxGuests} />
                  <ReviewRow label="Day price" value={`${inr(form.dayPrice)} per person`} />
                  <ReviewRow label="Night price" value={`${inr(form.nightPrice)} per person`} />
                  <ReviewRow label="Day stay" value={dayHours(form)} />
                  <ReviewRow label="Night stay" value={nightHours(form)} />
                </ReviewSection>

                <ReviewSection title="Amenities" onEdit={() => goToStep(4)}>
                  {form.amenities.length > 0 ? (
                    <p className="text-sm text-ink-900">{form.amenities.join(', ')}</p>
                  ) : (
                    <p className="text-sm text-ink-500">None selected</p>
                  )}
                </ReviewSection>

                <ReviewSection title="Additional charges" onEdit={() => goToStep(5)}>
                  <ReviewRow label="Kitchen use" value={form.kitchenCharge ? inr(form.kitchenCharge) : '—'} />
                  <ReviewRow label="Boat pickup and drop" value={form.boatPickupCharge ? inr(form.boatPickupCharge) : '—'} />
                </ReviewSection>

                <ReviewSection title="Photos" onEdit={() => goToStep(6)}>
                  <div className="flex flex-wrap gap-2">
                    {coverImagePreview && (
                      <div className="h-16 w-16 overflow-hidden rounded-md ring-2 ring-lake-800 ring-offset-1">
                        <img src={coverImagePreview} alt="Cover" className="h-full w-full object-cover" />
                      </div>
                    )}
                    {[...existingGalleryImages.map((img) => img.url), ...newGalleryPreviews].map((url, i) => (
                      <div key={i} className="h-16 w-16 overflow-hidden rounded-md">
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                </ReviewSection>

                <ReviewSection title="Contact details" onEdit={() => goToStep(7)}>
                  <ReviewRow label="Owner name" value={form.contactName} />
                  <ReviewRow
                    label="Contact number"
                    value={form.contactPhone ? <span className="font-mono">+91 {form.contactPhone}</span> : ''}
                  />
                </ReviewSection>
              </div>
            </div>
          )}
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {success && (
          <p className="mt-4 flex items-center gap-2 text-sm text-good">
            <Icon name="check_circle" />
            {success}
          </p>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
          <button type="button" onClick={goPrev} disabled={step === 1} className="btn-secondary">
            Previous
          </button>
          {step === STEP_COUNT ? (
            <button type="button" onClick={handleSubmit} disabled={saving} className="btn-primary">
              {saving ? 'Saving' : homestay ? 'Save changes' : 'Create homestay'}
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
    <section className="p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-ink-900">{title}</h3>
        <button type="button" onClick={onEdit} className="tap text-sm font-medium text-lake-800 hover:underline">
          Edit
        </button>
      </div>
      <div className="mt-2 space-y-1">{children}</div>
    </section>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="whitespace-pre-line text-ink-900">{value || '—'}</span>
    </div>
  );
}
