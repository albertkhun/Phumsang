import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import HomestayCard from '../components/common/HomestayCard';
import { PageHeader, EmptyState, CardSkeleton, LoadMore, CARD_GRID } from '../components/common/PageBits';
import useFavorites from '../hooks/useFavorites';
import useHomestayList from '../hooks/useHomestayList';
import useSeo from '../hooks/useSeo';
import { EXPLORE_SEO } from '../../seo/homestaySeo.js';

export default function Explore() {
  useSeo(EXPLORE_SEO);
  const { homestays, loading, loadingMore, error, moreError, hasMore, loadMore } = useHomestayList();
  const { favoriteIds, toggleFavorite: handleToggleFavorite } = useFavorites();

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader
            eyebrow="All stays"
            title={<>Explore <em>homestays</em></>}
            text="Discover floating homestays on Loktak Lake — quiet rooms on the phumdis, by day or by night."
            action={
              <Link to="/search" className="btn-ghost self-start text-[14px] md:self-auto">
                <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                Search by date
              </Link>
            }
          />

          {loading && (
            <div className={CARD_GRID}>
              {[0, 1, 2].map((i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          )}

          {!loading && error && <EmptyState tone="error" icon="cloud_off" title="Couldn't load homestays" text={error} />}

          {!loading && !error && homestays.length === 0 && (
            <EmptyState icon="cottage" title="No homestays yet" text="No homestays available right now. Check back soon." />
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
