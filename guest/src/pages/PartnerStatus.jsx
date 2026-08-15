import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { getMyApplications } from '../api/partnerApplicationApi';
import { useAuth } from '../context/AuthContext';

const OWNER_PORTAL_URL = import.meta.env.VITE_OWNER_APP_URL || 'http://localhost:5001';

export default function PartnerStatus() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.isApprovedOwner) {
      setLoading(false);
      return;
    }
    getMyApplications()
      .then((res) => {
        const latest = res.data[0];
        if (!latest) {
          navigate('/profile', { replace: true });
        } else {
          setApplication(latest);
        }
      })
      .catch(() => navigate('/profile', { replace: true }))
      .finally(() => setLoading(false));
  }, [user, navigate]);

  if (loading) return null;

  const isApproved = user?.isApprovedOwner;

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0 flex items-center justify-center px-margin-mobile py-section-padding">
        <div className="w-full max-w-lg bg-surface rounded-lg shadow-card p-8 md:p-10 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-surface-container-low rounded-full mb-6">
            <span className="material-symbols-outlined filled text-[32px] text-primary">
              {isApproved ? 'star' : 'schedule'}
            </span>
          </div>

          {isApproved ? (
            <>
              <h1 className="font-headline-md text-headline-md text-on-surface mb-4">
                You're a PhumdhiX Partner
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant mb-8">
                Welcome to the family! Your account has been approved. You can now manage your
                homestay listings and bookings with ease.
              </p>
              <a
                href={OWNER_PORTAL_URL}
                className="inline-flex items-center gap-2 bg-primary text-on-primary rounded-full px-8 py-4 font-label-sm text-label-sm uppercase tracking-wider hover:bg-primary/90 transition-colors"
              >
                Open Owner Portal
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </a>
            </>
          ) : (
            <>
              <h1 className="font-headline-md text-headline-md text-on-surface mb-4">
                Application Status: Pending
              </h1>
              <p className="font-body-md text-body-md text-on-surface-variant mb-8">
                Your application is currently under review. Our team is verifying your homestay
                details. We will notify you once the process is complete.
              </p>
              <button
                onClick={() => navigate('/profile')}
                className="bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors mb-8"
              >
                Back to Profile
              </button>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-1 rounded-full bg-primary" />
                <div className="flex-1 h-1 rounded-full bg-primary" />
                <div className="flex-1 h-1 rounded-full bg-outline-variant/40" />
              </div>
              <div className="flex justify-between mt-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant">Submitted</span>
                <span className="font-label-sm text-label-sm text-primary font-semibold">In Review</span>
                <span className="font-label-sm text-label-sm text-on-surface-variant">Approved</span>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
