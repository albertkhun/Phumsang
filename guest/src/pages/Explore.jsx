import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import { listHomestays } from '../api/homestayApi';
import { listFavoriteIds, addFavorite, removeFavorite } from '../api/favoriteApi';
import { useAuth } from '../context/AuthContext';

export default function Explore() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [homestays, setHomestays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listHomestays({ limit: 50 })
      .then((res) => {
        if (!cancelled) setHomestays(res.data.homestays);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    listFavoriteIds()
      .then((res) => setFavoriteIds(new Set(res.data)))
      .catch(() => {});
  }, [isAuthenticated]);

  const handleToggleFavorite = async (homestayId) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const isFav = favoriteIds.has(homestayId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      isFav ? next.delete(homestayId) : next.add(homestayId);
      return next;
    });
    try {
      isFav ? await removeFavorite(homestayId) : await addFavorite(homestayId);
    } catch {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        isFav ? next.add(homestayId) : next.delete(homestayId);
        return next;
      });
    }
  };

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-12">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface mb-3">
            Explore Homestays
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-10 max-w-2xl">
            Discover floating homestays on Loktak Lake. Experience the calm of atmospheric luxury.
          </p>
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-lg overflow-hidden border border-outline-variant/10 animate-pulse">
                  <div className="aspect-[16/9] bg-surface-container" />
                  <div className="p-6 space-y-4">
                    <div className="h-5 bg-surface-container rounded w-3/4" />
                    <div className="h-4 bg-surface-container rounded w-full" />
                    <div className="h-4 bg-surface-container rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <p className="font-body-md text-body-md text-error text-center py-12">{error}</p>
          )}

          {!loading && !error && homestays.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              No homestays available right now.
            </p>
          )}

          {!loading && !error && homestays.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {homestays.map((homestay) => (
                <HomestayCard
                  key={homestay._id}
                  homestay={homestay}
                  isFavorite={favoriteIds.has(homestay._id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
