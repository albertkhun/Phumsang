import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { submitApplication } from '../api/partnerApplicationApi';
import { useAuth } from '../context/AuthContext';
import { isValidLocalPhone, sanitizeLocalPhone, toApiPhone, toLocalPhone } from '../utils/phone';

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

// Anyone can apply — no account needed. phumdix.in verifies the applicant
// (phone call, visit…) and, once approved, emails a link to create the
// owner account.
export default function BecomePartnerForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({ fullName: '', phone: '', email: '', homestayName: '', location: '' });
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Prefill from the signed-in account (still editable).
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      fullName: f.fullName || user.fullName || '',
      phone: f.phone || toLocalPhone(user.phone),
      email: f.email || user.email || '',
    }));
  }, [user]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleFileChange = (e) => {
    setPhotos(Array.from(e.target.files || []).slice(0, 6));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) return setError('Please enter your full name.');
    if (!isValidLocalPhone(form.phone)) return setError('Enter a valid 10-digit mobile number.');
    if (!isEmail(form.email)) return setError('Enter a valid email address.');
    if (!form.homestayName.trim()) return setError('Please enter your homestay name.');
    if (!form.location.trim()) return setError('Please enter where your homestay is.');

    setError(null);
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', form.fullName.trim());
      formData.append('contactNumber', toApiPhone(form.phone));
      formData.append('email', form.email.trim());
      formData.append('homestayName', form.homestayName.trim());
      formData.append('location', form.location.trim());
      photos.forEach((file) => formData.append('photos', file));

      await submitApplication(formData);
      navigate('/become-partner/submitted', { state: { email: form.email.trim() } });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const label = 'mb-2 block font-body-md text-[13px] font-medium text-on-surface';
  const input =
    'w-full rounded-md border border-outline-variant bg-surface-bright px-4 py-3 font-body-md text-[15px] text-on-surface outline-none transition-shadow placeholder:text-outline focus:border-primary focus:ring-4 focus:ring-primary/10';

  const SectionHead = ({ n, title, icon }) => (
    <div className="mb-6 flex items-center gap-3">
      <span className="text-[15px] text-tertiary font-bold">{n}</span>
      <h2 className="font-headline-md text-[24px] font-bold text-on-surface">{title}</h2>
      <span className="material-symbols-outlined ml-auto text-[22px] text-outline">{icon}</span>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />

      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto grid max-w-container-max grid-cols-1 gap-10 px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          {/* Intro */}
          <div className="lg:sticky lg:top-28 lg:h-fit">
            <p className="eyebrow mb-4">For homestay owners</p>
            <h1 className="font-display-lg-mobile text-[38px] font-bold leading-[1.05] tracking-[-0.025em] text-on-surface md:text-[56px]">
              Become a phumdix.in <em className="text-primary not-italic">partner</em>
            </h1>
            <p className="mt-5 max-w-md font-body-md text-[16px] leading-relaxed text-on-surface-variant md:text-[17px]">
              List your floating homestay on phumdix.in and welcome guests to Loktak Lake. No account needed to apply.
            </p>
            <div className="relative mt-8 hidden aspect-[4/3] overflow-hidden rounded-lg lg:block">
              <img src="/loktak-lake-hero.jpg" alt="" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#10262c]/70 to-transparent" />
              <ul className="absolute bottom-5 left-5 right-5 space-y-2 font-body-md text-[14px] text-white">
                {['Free to list', 'Verified by our local team', 'Guests pay an advance online'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-primary-fixed">check_circle</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="card p-6 md:p-10" noValidate>
            <SectionHead n="01" title="About you" icon="person" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className={label} htmlFor="bp-name">Full name</label>
                <input id="bp-name" className={input} value={form.fullName} onChange={set('fullName')} autoComplete="name" />
              </div>
              <div>
                <label className={label} htmlFor="bp-phone">Phone number</label>
                <div className="flex items-center gap-2.5 rounded-md border border-outline-variant bg-surface-bright px-4 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10">
                  <span className="border-r border-outline-variant pr-2.5 font-body-md text-[15px] font-medium text-on-surface-variant">+91</span>
                  <input
                    id="bp-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: sanitizeLocalPhone(e.target.value) }))}
                    className="min-w-0 flex-1 bg-transparent py-3 font-body-md text-[15px] text-on-surface outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    placeholder="98765 43210"
                  />
                </div>
              </div>
              <div>
                <label className={label} htmlFor="bp-email">Email address</label>
                <input id="bp-email" type="email" className={input} value={form.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" />
                <p className="mt-1.5 font-body-md text-[12px] text-on-surface-variant">Your owner account link is sent here.</p>
              </div>
            </div>

            <div className="my-10 h-px bg-outline-variant" />

            <SectionHead n="02" title="Your homestay" icon="cottage" />
            <div className="grid grid-cols-1 gap-5">
              <div>
                <label className={label} htmlFor="bp-homestay">Homestay name</label>
                <input id="bp-homestay" className={input} value={form.homestayName} onChange={set('homestayName')} />
              </div>
              <div>
                <label className={label} htmlFor="bp-location">Homestay location</label>
                <input id="bp-location" className={input} value={form.location} onChange={set('location')} placeholder="Village / area on Loktak Lake" />
              </div>
              <div>
                <span className={label}>
                  Photos <span className="font-normal text-on-surface-variant">(optional, up to 6)</span>
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`w-full rounded-md border-2 border-dashed px-4 py-8 text-center transition-colors ${
                    photos.length
                      ? 'border-secondary/50 bg-secondary-container/50 text-on-secondary-container'
                      : 'border-outline-variant text-on-surface-variant hover:border-primary hover:bg-surface-container-low hover:text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined mb-1 block text-[32px]">{photos.length ? 'photo_library' : 'add_photo_alternate'}</span>
                  <span className="font-body-md text-[15px] font-medium">
                    {photos.length ? `${photos.length} photo${photos.length > 1 ? 's' : ''} selected` : 'Add photos of your homestay'}
                  </span>
                </button>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleFileChange} />
              </div>
            </div>

            {error && <p className="mt-6 rounded-md bg-error-container px-4 py-3 font-body-md text-[14px] text-on-error-container">{error}</p>}

            <button type="submit" disabled={submitting} className="btn-accent mt-8 w-full py-4 text-[16px]">
              {submitting ? 'Submitting…' : 'Submit application'}
              {!submitting && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>

            <p className="mt-4 text-center font-body-md text-[13px] text-on-surface-variant">
              Our team will verify your homestay (by phone or a visit). Once approved, you&apos;ll get an email to create your owner account.
            </p>
          </form>
        </section>
      </main>

      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
