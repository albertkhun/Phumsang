import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { listHomestays } from '../api/homestayApi';
import { listFavoriteIds, addFavorite, removeFavorite } from '../api/favoriteApi';
import { useAuth } from '../context/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatTypes(typesStr) {
  if (!typesStr) return null;
  const labels = typesStr.split(',').map((t) => (t === 'day' ? 'Day Stay' : t === 'night' ? 'Night Stay' : t));
  return labels.join(' & ');
}

export default function SearchResults() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const dateLabel = formatDate(searchParams.get('date'));
  const typeLabel = formatTypes(searchParams.get('types'));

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
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:font-headline-md md:text-headline-md text-on-surface mb-6">
            Search Results
          </h1>

          {(dateLabel || typeLabel) && (
            <div className="bg-surface rounded-lg shadow-card px-6 py-4 mb-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 font-body-md text-body-md text-on-surface">
                {dateLabel && (
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-outline">calendar_today</span>
                    {dateLabel}
                  </span>
                )}
                {dateLabel && typeLabel && <span className="text-on-surface-variant">•</span>}
                {typeLabel && (
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-outline">bed</span>
                    {typeLabel}
                  </span>
                )}
              </div>
              <Link
                to="/search"
                className="inline-flex items-center gap-2 bg-primary text-on-primary rounded-full px-5 py-2.5 font-body-md text-body-md font-semibold hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">edit</span>
                Modify Search
              </Link>
            </div>
          )}
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-lg overflow-hidden border border-outline-variant/10 animate-pulse">
                  <div className="aspect-[4/3] bg-surface-container" />
                  <div className="p-6 space-y-4">
                    <div className="h-5 bg-surface-container rounded w-3/4" />
                    <div className="h-4 bg-surface-container rounded w-1/2" />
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
              No homestays match your search.
            </p>
          )}

          {!loading && !error && homestays.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {homestays.map((homestay) => {
                const isFavorite = favoriteIds.has(homestay._id);
                return (
                  <article
                    key={homestay._id}
                    className="relative bg-surface rounded-lg shadow-card overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300"
                  >
                    <Link to={`/homestays/${homestay._id}`} className="relative aspect-[4/3] w-full overflow-hidden block">
                      <img
                        alt={homestay.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        src={homestay.coverImage?.url}
                      />
                    </Link>
                    <button
                      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      onClick={() => handleToggleFavorite(homestay._id)}
                      className={`absolute top-4 right-4 bg-surface/90 backdrop-blur-sm p-2 rounded-full shadow-sm transition-colors ${
                        isFavorite ? 'text-error' : 'text-on-surface-variant hover:text-error'
                      }`}
                    >
                      <span className={`material-symbols-outlined ${isFavorite ? 'filled' : ''}`}>favorite</span>
                    </button>
                    <div className="p-6">
                      <h3 className="font-headline-md text-[20px] leading-tight text-on-surface mb-1">
                        {homestay.title}
                      </h3>
                      {homestay.address && (
                        <p className="flex items-center gap-1 font-body-md text-body-md text-on-surface-variant mb-4">
                          <span className="material-symbols-outlined text-[18px]">location_on</span>
                          {homestay.address}
                        </p>
                      )}
                      <div className="flex flex-col gap-2 pt-4 border-t border-outline-variant/20">
                        <div className="flex justify-between items-center">
                          <span className="font-label-sm text-label-sm text-on-surface-variant uppercase">
                            Day Stay
                          </span>
                          <span className="font-body-md text-body-md text-on-surface font-semibold bg-secondary-container px-2 py-0.5 rounded">
                            ₹{homestay.dayPrice}/person
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="font-label-sm text-label-sm text-on-surface-variant uppercase">
                            Night Stay
                          </span>
                          <span className="font-body-md text-body-md text-on-surface font-semibold bg-secondary-container px-2 py-0.5 rounded">
                            ₹{homestay.nightPrice}/person
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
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
