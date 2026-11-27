import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import { EmptyState } from '../components/common/PageBits';

const PartnerStatus = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex flex-grow items-center justify-center px-margin-mobile pb-24 pt-[120px] md:pb-section-padding">
        <div className="w-full max-w-lg">
          <p className="eyebrow mb-4 flex justify-center">For homestay owners</p>
          <h1 className="mb-8 text-center font-display-lg-mobile text-[36px] font-bold leading-[1.08] tracking-[-0.02em] text-on-surface md:text-[48px]">
            Partner <em className="text-primary not-italic">status</em>
          </h1>
          <EmptyState
            icon="construction"
            title="Coming soon"
            text="Partner status page is currently under development."
            actionLabel="Apply to become a partner"
            actionTo="/become-partner"
          />
        </div>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
};

export default PartnerStatus;
