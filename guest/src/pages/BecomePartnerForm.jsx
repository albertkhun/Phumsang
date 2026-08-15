import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { submitApplication } from '../api/partnerApplicationApi';
import { useAuth } from '../context/AuthContext';

export default function BecomePartnerForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [homestayName, setHomestayName] = useState('');
  const [location, setLocation] = useState('');
  const [roomsCount, setRoomsCount] = useState('');
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    setPhotos(files);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !homestayName.trim()) {
      setError('Full name and homestay name are required.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName.trim());
      formData.append('contactNumber', user.phone);
      formData.append('homestayName', homestayName.trim());
      if (location.trim()) formData.append('location', location.trim());
      if (roomsCount) formData.append('roomsCount', roomsCount);
      photos.forEach((file) => formData.append('photos', file));

      await submitApplication(formData);
      navigate('/become-partner/submitted');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-2xl mx-auto px-margin-mobile md:px-gutter pt-12 text-center">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-primary mb-3">
            Become a PhumdhiX Partner
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-10">
            List your floating homestay on PhumdhiX and welcome guests to Loktak Lake.
          </p>
        </section>

        <section className="max-w-2xl mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          <form onSubmit={handleSubmit} className="bg-surface rounded-lg shadow-card p-6 md:p-10">
            <h2 className="flex items-center gap-2 font-headline-md text-[20px] font-semibold text-on-surface mb-6">
              <span className="material-symbols-outlined">person</span>
              Personal Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div>
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Chinglen Singh"
                  className="w-full bg-surface-container-low rounded-full px-4 py-3.5 font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                  Phone Number (Verified)
                </label>
                <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-3.5">
                  <span className="material-symbols-outlined text-primary text-[18px]">verified</span>
                  <span className="font-body-md text-body-md text-on-surface-variant">{user?.phone}</span>
                </div>
              </div>
            </div>

            <hr className="border-outline-variant/30 mb-8" />

            <h2 className="flex items-center gap-2 font-headline-md text-[20px] font-semibold text-on-surface mb-6">
              <span className="material-symbols-outlined">home</span>
              Homestay Information
            </h2>

            <div className="mb-6">
              <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                Homestay Name
              </label>
              <input
                type="text"
                value={homestayName}
                onChange={(e) => setHomestayName(e.target.value)}
                placeholder="e.g. Tranquil Waters Sangai"
                className="w-full bg-surface-container-low rounded-full px-4 py-3.5 font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                  Location (Village/Area)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Sendra, Loktak Lake"
                  className="w-full bg-surface-container-low rounded-full px-4 py-3.5 font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                  Number of Rooms
                </label>
                <select
                  value={roomsCount}
                  onChange={(e) => setRoomsCount(e.target.value)}
                  className="w-full bg-surface-container-low rounded-full px-4 py-3.5 font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-primary/30 appearance-none"
                >
                  <option value="">Select rooms</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-8">
              <label className="block font-label-sm text-label-sm text-on-surface-variant uppercase mb-2">
                Images (Optional – Show us your Phumdhi)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-outline-variant rounded-md py-10 flex flex-col items-center gap-2 hover:bg-surface-container-low transition-colors"
              >
                <span className="flex items-center justify-center h-10 w-10 bg-surface-container-low rounded-full text-primary">
                  <span className="material-symbols-outlined">add_photo_alternate</span>
                </span>
                <span className="font-body-md text-body-md text-on-surface">
                  {photos.length > 0 ? `${photos.length} photo(s) selected` : 'Click to upload photos'}
                </span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  SVG, PNG, JPG (max. 800x400px)
                </span>
              </button>
            </div>

            {error && <p className="font-body-md text-body-md text-error mb-4">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="bg-primary text-on-primary rounded-full px-8 py-3.5 font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit Application'}
            </button>
          </form>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
