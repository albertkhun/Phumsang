import { useEffect, useState } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import { PageHeader, EmptyState, CardSkeleton, CARD_GRID } from '../components/common/PageBits';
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
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader eyebrow="Saved" title={<>Your <em>favourites</em></>} text="Floating homestays you've saved for later." />

          {loading && (
            <div className={CARD_GRID}>
              {[0, 1, 2].map((i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          )}

          {!loading && error && <EmptyState tone="error" icon="cloud_off" title="Couldn't load favourites" text={error} />}

          {!loading && !error && favorites.length === 0 && (
            <EmptyState
              icon="favorite"
              title="Nothing saved yet"
              text="You haven't saved any homestays yet. Tap the heart on a stay to keep it here."
              actionLabel="Explore homestays"
              actionTo="/explore"
            />
          )}

          {!loading && !error && favorites.length > 0 && (
            <div className={CARD_GRID}>
              {favorites.map((homestay) => (
                <HomestayCard key={homestay._id} homestay={homestay} isFavorite onToggleFavorite={handleToggleFavorite} />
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
