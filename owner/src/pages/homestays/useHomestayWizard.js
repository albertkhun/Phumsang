import { useEffect, useState } from 'react';
import {
  getMyHomestays,
  getApprovedApplication,
  createHomestay,
  updateHomestay,
} from '../../api/ownerApi';
import { getPublicConfig } from '../../api/configApi';
import { AMENITIES } from '../../constants/amenities';
import { resizeImage } from '../../utils/image';
import { TIME_KEYS, sameTimes } from '../../utils/stayTimes';

export const STEP_COUNT = 8;

export const STEP_LABELS = [
  'Basic information',
  'Location',
  'Capacity, prices and times',
  'Amenities',
  'Additional charges',
  'Photos',
  'Contact details',
  'Review',
];

const emptyForm = {
  title: '',
  description: '',
  address: '',
  lat: '',
  lng: '',
  rooms: '',
  maxGuests: '',
  dayPrice: '',
  nightPrice: '',
  dayCheckIn: '',
  dayCheckOut: '',
  nightCheckIn: '',
  nightCheckOut: '',
  amenities: [],
  kitchenCharge: '',
  boatPickupCharge: '',
  contactName: '',
  contactPhone: '',
};

// homestayId: pass an existing homestay's _id to edit it, or omit/undefined
// to create a brand new homestay. This lets the same wizard power both the
// "Add New Homestay" flow and "Edit Homestay" for any one of the owner's
// (possibly multiple) listings.
// firstStep: the step to open on (1 unless a link asks for another).
export default function useHomestayWizard(homestayId, firstStep = 1) {
  const [homestay, setHomestay] = useState(null); // existing doc, if any
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [step, setStep] = useState(firstStep);
  const [stepErrors, setStepErrors] = useState({});
  const [form, setForm] = useState(emptyForm);
  // The check-in / check-out times the form started with. They are only sent
  // when changed: a homestay on Phumsang's default times keeps following them.
  const [initialTimes, setInitialTimes] = useState(null);

  // Cover photo: existing (already uploaded) vs a newly picked local file.
  const [existingCoverImage, setExistingCoverImage] = useState(null);
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [coverImagePreview, setCoverImagePreview] = useState('');
  // Removing saved photos only takes effect on save, together with the new
  // ones, so the live listing is never left without photos.
  const [coverRemoved, setCoverRemoved] = useState(false);
  const [removedGalleryIds, setRemovedGalleryIds] = useState([]);

  // Gallery photos: existing (already uploaded) vs newly picked local files
  // (added on save).
  const [existingGalleryImages, setExistingGalleryImages] = useState([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState([]);
  const [newGalleryPreviews, setNewGalleryPreviews] = useState([]);

  const load = () => {
    if (!homestayId) {
      // Create-new flow: start blank, prefilled from the approved partner
      // application when this is the owner's first homestay.
      setHomestay(null);
      setForm(emptyForm);
      setExistingCoverImage(null);
      setExistingGalleryImages([]);
      setLoading(false);
      getPublicConfig()
        .then((res) => {
          const times = res.data?.stayTimes;
          if (!times) return;
          setInitialTimes(times);
          setForm((f) => ({ ...f, ...Object.fromEntries(TIME_KEYS.map((key) => [key, f[key] || times[key]])) }));
        })
        .catch(() => {}); // the owner fills them in
      Promise.all([getMyHomestays(), getApprovedApplication()])
        .then(([mine, app]) => {
          if ((mine.data || []).length > 0 || !app.data) return;
          const a = app.data;
          setForm((f) => ({
            ...f,
            title: f.title || a.homestayName || '',
            address: f.address || a.location || '',
            contactName: f.contactName || a.fullName || '',
            contactPhone: f.contactPhone || a.contactNumber || '',
          }));
        })
        .catch(() => {});
      return;
    }
    setLoading(true);
    getMyHomestays()
      .then((res) => {
        const existing = (res.data || []).find((h) => h._id === homestayId) || null;
        setHomestay(existing);
        if (!existing) {
          setError('Homestay not found, or it does not belong to your account.');
        }
        if (existing) {
          setForm({
            title: existing.title || '',
            description: existing.description || '',
            address: existing.address || '',
            lat: existing.location?.lat ?? '',
            lng: existing.location?.lng ?? '',
            rooms: existing.rooms ?? '',
            maxGuests: existing.maxGuests ?? '',
            dayPrice: existing.dayPrice ?? '',
            nightPrice: existing.nightPrice ?? '',
            ...Object.fromEntries(TIME_KEYS.map((key) => [key, existing.stayTimes?.[key] || ''])),
            amenities: existing.amenities || [],
            kitchenCharge: existing.kitchenCharge ?? '',
            boatPickupCharge: existing.boatPickupCharge ?? '',
            contactName: existing.contactName || '',
            contactPhone: existing.contactPhone || '',
          });
          setInitialTimes(existing.stayTimes || null);
          setExistingCoverImage(existing.coverImage || null);
          setExistingGalleryImages(existing.images || []);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [homestayId]);

  // Revoke object URLs for locally-picked images on unmount.
  useEffect(
    () => () => {
      if (coverImagePreview) URL.revokeObjectURL(coverImagePreview);
      newGalleryPreviews.forEach((url) => URL.revokeObjectURL(url));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setStepErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const toggleAmenity = (name) => {
    setForm((prev) => {
      const has = prev.amenities.includes(name);
      return {
        ...prev,
        amenities: has ? prev.amenities.filter((a) => a !== name) : [...prev.amenities, name],
      };
    });
  };

  const setCoverImage = (file) => {
    if (!file) return;
    if (coverImagePreview) URL.revokeObjectURL(coverImagePreview);
    setCoverImageFile(file);
    setCoverImagePreview(URL.createObjectURL(file));
    setStepErrors((prev) => ({ ...prev, coverImage: undefined }));
  };

  // Clears the cover, picked or saved; a new one must be chosen before saving.
  const removeCoverImage = () => {
    setCoverRemoved(true);
    if (coverImagePreview) URL.revokeObjectURL(coverImagePreview);
    setCoverImageFile(null);
    setCoverImagePreview('');
  };

  // Back to the saved cover.
  const restoreCoverImage = () => {
    removeCoverImage();
    setCoverRemoved(false);
    setStepErrors((prev) => ({ ...prev, coverImage: undefined }));
  };

  const savedCover = coverRemoved ? null : existingCoverImage;
  const keptGalleryImages = existingGalleryImages.filter((img) => !removedGalleryIds.includes(img.publicId));

  const totalGalleryCount = () => keptGalleryImages.length + newGalleryFiles.length;

  const addGalleryImages = (files) => {
    const room = 20 - totalGalleryCount();
    const accepted = files.slice(0, Math.max(room, 0));
    setNewGalleryFiles((prev) => [...prev, ...accepted]);
    setNewGalleryPreviews((prev) => [...prev, ...accepted.map((f) => URL.createObjectURL(f))]);
    setStepErrors((prev) => ({ ...prev, gallery: undefined }));
  };

  const removeNewGalleryImage = (index) => {
    setNewGalleryPreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
    setNewGalleryFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingGalleryImage = (publicId) => setRemovedGalleryIds((prev) => [...prev, publicId]);

  const restoreGalleryImages = () => {
    setRemovedGalleryIds([]);
    setStepErrors((prev) => ({ ...prev, gallery: undefined }));
  };

  const validators = {
    1: () => {
      const errs = {};
      if (!form.title.trim()) errs.title = 'Homestay name is required.';
      return errs;
    },
    2: () => {
      const errs = {};
      if (!form.address.trim()) errs.address = 'Address / village is required.';
      return errs;
    },
    3: () => {
      const errs = {};
      if (form.rooms !== '' && Number(form.rooms) < 1) errs.rooms = 'Number of rooms must be at least 1.';
      if (form.maxGuests !== '' && Number(form.maxGuests) < 1) errs.maxGuests = 'Maximum guests must be at least 1.';
      if (form.dayPrice === '' || Number(form.dayPrice) < 0) errs.dayPrice = 'Day stay price is required.';
      if (form.nightPrice === '' || Number(form.nightPrice) < 0)
        errs.nightPrice = 'Night stay price is required.';
      TIME_KEYS.forEach((key) => {
        if (!form[key]) errs[key] = `${key.endsWith('In') ? 'Check-in' : 'Check-out'} time is required.`;
      });
      if (form.dayCheckIn && form.dayCheckOut && form.dayCheckOut <= form.dayCheckIn)
        errs.dayCheckOut = 'Day check-out must be later than its check-in.';
      return errs;
    },
    4: () => {
      const errs = {};
      if (form.amenities.length === 0) errs.amenities = 'Select at least one amenity.';
      return errs;
    },
    5: () => ({}), // optional charges, nothing required
    6: () => {
      const errs = {};
      if (!coverImageFile && !savedCover) errs.coverImage = 'Cover photo is required.';
      const count = totalGalleryCount();
      if (count < 1) errs.gallery = 'Upload at least 1 gallery photo.';
      if (count > 20) errs.gallery = 'You can upload a maximum of 20 gallery photos.';
      return errs;
    },
    7: () => {
      const errs = {};
      if (!form.contactName.trim()) errs.contactName = 'Owner name is required.';
      if (!form.contactPhone.trim() || form.contactPhone.length !== 10)
        errs.contactPhone = 'A valid 10-digit contact number is required.';
      return errs;
    },
    8: () => ({}),
  };

  const validateStep = (targetStep) => {
    const errs = validators[targetStep] ? validators[targetStep]() : {};
    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEP_COUNT));
  };

  const goPrev = () => {
    setStepErrors({});
    setStep((s) => Math.max(s - 1, 1));
  };

  const goToStep = (target) => {
    // Only allow jumping backward freely (e.g. from the review step); jumping
    // forward requires passing validation for every step in between.
    if (target <= step) {
      setStepErrors({});
      setStep(target);
      return;
    }
    for (let s = step; s < target; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }
    setStepErrors({});
    setStep(target);
  };

  const handleSubmit = async () => {
    for (let s = 1; s <= 7; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const formData = new FormData();
      formData.append('title', form.title);
      formData.append('description', form.description);
      formData.append('address', form.address);
      formData.append('lat', form.lat);
      formData.append('lng', form.lng);
      formData.append('rooms', form.rooms);
      formData.append('maxGuests', form.maxGuests);
      formData.append('dayPrice', form.dayPrice);
      formData.append('nightPrice', form.nightPrice);
      if (!sameTimes(form, initialTimes)) {
        formData.append('stayTimes', JSON.stringify(Object.fromEntries(TIME_KEYS.map((key) => [key, form[key]]))));
      }
      formData.append('amenities', JSON.stringify(form.amenities));
      formData.append('kitchenCharge', form.kitchenCharge || 0);
      formData.append('boatPickupCharge', form.boatPickupCharge || 0);
      formData.append('contactName', form.contactName);
      formData.append('contactPhone', form.contactPhone);

      // Smaller photos upload much faster; the server keeps 1600px either way.
      const [cover, ...gallery] = await Promise.all(
        [coverImageFile, ...newGalleryFiles].map((file) => (file ? resizeImage(file) : null))
      );
      if (cover) formData.append('coverImage', cover);
      gallery.forEach((file) => formData.append('galleryImages', file));
      if (removedGalleryIds.length) formData.append('removedImages', JSON.stringify(removedGalleryIds));

      let res;
      if (homestay) {
        res = await updateHomestay(homestay._id, formData);
      } else {
        res = await createHomestay(formData);
      }

      setHomestay(res.data);
      setExistingCoverImage(res.data.coverImage);
      setExistingGalleryImages(res.data.images || []);
      setCoverImageFile(null);
      setCoverImagePreview('');
      setCoverRemoved(false);
      setRemovedGalleryIds([]);
      setNewGalleryFiles([]);
      setNewGalleryPreviews([]);
      setSuccess('Homestay saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return {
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
    coverImagePreview: coverImagePreview || savedCover?.url || '',
    hasCoverImage: Boolean(coverImageFile || savedCover),
    // A saved cover that this edit replaces or removes.
    coverChanged: Boolean(existingCoverImage && (coverImageFile || coverRemoved)),
    setCoverImage,
    removeCoverImage,
    restoreCoverImage,
    existingGalleryImages: keptGalleryImages,
    removedGalleryCount: removedGalleryIds.length,
    restoreGalleryImages,
    newGalleryPreviews,
    galleryCount: totalGalleryCount(),
    addGalleryImages,
    removeNewGalleryImage,
    removeExistingGalleryImage,
    goNext,
    goPrev,
    goToStep,
    handleSubmit,
  };
}