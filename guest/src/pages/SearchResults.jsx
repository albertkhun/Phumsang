import { Link, useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import { PageHeader, EmptyState, CardSkeleton, LoadMore, CARD_GRID } from '../components/common/PageBits';
import useFavorites from '../hooks/useFavorites';
import useHomestayList from '../hooks/useHomestayList';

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
  const [searchParams] = useSearchParams();

  const date = searchParams.get('date');
  const types = searchParams.get('types');
  const dateLabel = formatDate(date);
  const typeLabel = formatTypes(types);

  const { homestays, total, loading, loadingMore, error, moreError, hasMore, loadMore } = useHomestayList({
    ...(date ? { date } : {}),
    ...(types ? { types } : {}),
  });

  const { favoriteIds, toggleFavorite: handleToggleFavorite } = useFavorites();

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader
            eyebrow="Search"
            title={<>Stays <em>available</em></>}
            text={!loading && !error ? `${total} ${total === 1 ? 'homestay matches' : 'homestays match'} your search.` : undefined}
            action={
              (dateLabel || typeLabel) && (
                <div className="flex flex-wrap items-center gap-2">
                  {dateLabel && (
                    <span className="chip">
                      <span className="material-symbols-outlined text-[16px] text-tertiary">calendar_today</span>
                      {dateLabel}
                    </span>
                  )}
                  {typeLabel && (
                    <span className="chip">
                      <span className="material-symbols-outlined text-[16px] text-tertiary">bed</span>
                      {typeLabel}
                    </span>
                  )}
                  <Link to="/search" className="btn-primary px-4 py-2 text-[13px]">
                    <span className="material-symbols-outlined text-[16px]">tune</span>
                    Modify
                  </Link>
                </div>
              )
            }
          />

          {loading && (
            <div className={CARD_GRID}>
              {[0, 1, 2].map((i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          )}

          {!loading && error && <EmptyState tone="error" icon="cloud_off" title="Search failed" text={error} />}

          {!loading && !error && homestays.length === 0 && (
            <EmptyState
              icon="search_off"
              title="No stays on those dates"
              text="No homestays match your search. Try another date or stay type."
              actionLabel="Modify search"
              actionTo="/search"
            />
          )}

          {!loading && !error && homestays.length > 0 && (
            <div className={CARD_GRID}>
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
          {!loading && !error && <LoadMore hasMore={hasMore} loading={loadingMore} error={moreError} onClick={loadMore} />}
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
