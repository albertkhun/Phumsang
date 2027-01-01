import { Link } from 'react-router-dom';

// Home page partner offer: replaces "Available Homestays" when none is live,
// and sits below the listing while only a few are.
export default function FoundingPartnerBanner() {
  return (
    <div className="grid overflow-hidden rounded-3xl bg-[#FFF0F0] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-center xl:grid-cols-[280px_minmax(0,1fr)_auto]">
      <img
        src="/founding-partner-house.webp"
        width="512"
        height="512"
        loading="lazy"
        decoding="async"
        alt="Illustration of a wooden stilt house on Loktak Lake"
        className="mx-auto w-full max-w-md mix-blend-multiply [mask-image:radial-gradient(ellipse_at_center,black_62%,transparent_100%)]"
      />

      <div className="px-6 pb-6 text-center md:py-10 md:text-left xl:border-l xl:border-secondary/50 xl:px-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-orange-brand-200/70 px-4 py-1.5 text-[13px] font-bold uppercase text-on-primary-fixed-variant sm:text-[15px]">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">rocket_launch</span>
          Phumsang is coming soon
        </p>
        <h2 className="mt-3 font-display text-[27px] font-bold leading-[1.15] tracking-[-0.02em] text-on-surface lg:text-[36px]">
          Be the <span className="text-primary">Founding Partner</span>
        </h2>
        <p className="mt-1 font-display text-[19px] font-bold leading-snug text-on-surface lg:text-[22px]">
          and get our Pro Plan for <span className="whitespace-nowrap text-primary">3 Months Free!</span>
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-secondary-container px-4 py-1.5 text-[13px] font-semibold text-on-secondary-fixed sm:text-[14px]">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">redeem</span>
          Limited Founding Partner Offer
        </p>
      </div>

      <div className="px-6 pb-8 md:col-start-2 xl:col-start-3 xl:py-8 xl:pl-0 xl:pr-8">
        <Link
          to="/become-partner"
          className="group flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-btn px-8 py-4 text-[16px] font-bold text-white transition-colors hover:bg-brand md:inline-flex"
        >
          List your homestay
          <span className="material-symbols-outlined text-[20px] transition-transform group-hover:translate-x-1" aria-hidden="true">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}