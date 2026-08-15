import { useEffect, useState } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import { listFavorites, removeFavorite } from '../api/favoriteApi';

export default function Favorites() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    listFavorites()
      .then((res) => {
        if (!cancelled) setFavorites(res.data);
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

  const handleToggleFavorite = async (homestayId) => {
    setFavorites((prev) => prev.filter((h) => h._id !== homestayId));
    try {
      await removeFavorite(homestayId);
    } catch {
      // Re-fetch to restore correct state on failure.
      listFavorites()
        .then((res) => setFavorites(res.data))
        .catch(() => {});
    }
  };

  return (
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-12">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:text-headline-md md:font-headline-md text-on-surface mb-3">
            Favorites
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-10">
            Your saved floating homestays.
          </p>
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[0, 1, 2].map((i) => (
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

          {!loading && !error && favorites.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              You haven't saved any homestays yet.
            </p>
          )}

          {!loading && !error && favorites.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {favorites.map((homestay) => (
                <HomestayCard
                  key={homestay._id}
                  homestay={homestay}
                  isFavorite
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
