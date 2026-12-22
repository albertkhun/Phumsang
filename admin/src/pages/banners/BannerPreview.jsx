// Mirrors the guest website's carousel slide (guest/src/components/home/BannerCarousel.jsx)
// so admins can check a banner on desktop and mobile before publishing.

export const chipFor = (b) =>
  ({
    new_homestay: 'New on Phumsang',
    homestay_offer: 'Special offer',
    festival_offer: b.festivalName ? `${b.festivalName} offer` : 'Festival offer',
    promo_code: 'Promo code',
    instagram: 'Instagram',
    apply_partner: 'For homestay owners',
  })[b.type] || '';

export default function BannerPreview({ banner, imageUrl, mobileImageUrl, mobile = false, couponCode }) {
  const img = mobile ? mobileImageUrl || imageUrl : imageUrl;
  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-[#004d40] text-white ${mobile ? 'h-[380px] w-[230px]' : 'h-[260px] w-full'}`}
      style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
    >
      {img ? <img src={img} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <div
        className="absolute inset-0"
        style={{
          background: mobile
            ? 'linear-gradient(to top, rgba(17,24,39,0.9) 0%, rgba(17,24,39,0.45) 55%, rgba(17,24,39,0.1) 100%)'
            : 'linear-gradient(to right, rgba(17,24,39,0.85) 0%, rgba(17,24,39,0.45) 50%, rgba(17,24,39,0.05) 100%)',
        }}
      />
      <div className={`relative flex h-full flex-col ${mobile ? 'justify-end p-4' : 'max-w-[62%] justify-center p-7'}`}>
        <span className="mb-2 inline-flex w-fit rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
          {chipFor(banner)}
        </span>
        <p className={`font-bold leading-tight ${mobile ? 'text-lg' : 'text-2xl'}`}>{banner.title || 'Banner title'}</p>
        {banner.subtitle && <p className={`mt-1.5 opacity-90 ${mobile ? 'text-xs' : 'text-sm'}`}>{banner.subtitle}</p>}
        {banner.offerDetails && <p className="mt-1 text-xs font-semibold text-brand-light">{banner.offerDetails}</p>}
        {couponCode && (
          <span className="mt-2 inline-flex w-fit rounded-md border border-dashed border-white/70 px-2 py-0.5 font-mono text-xs">{couponCode}</span>
        )}
        <span className={`mt-3 inline-flex w-fit rounded-full bg-white font-semibold text-ink-900 ${mobile ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}>
          {banner.buttonText || 'Button'}
        </span>
      </div>
    </div>
  );
}
