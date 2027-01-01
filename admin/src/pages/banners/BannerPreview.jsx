import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';

// Mirrors the guest website's carousel slide (guest/src/components/home/BannerCarousel.jsx)
// so admins can check a banner on desktop and mobile before publishing. It uses
// the website's font, colours and radii, not the admin portal's.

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
      className={`relative overflow-hidden rounded-[24px] bg-[#004d40] text-white ${mobile ? 'h-[380px] w-[230px]' : 'h-[260px] w-full'}`}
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
        <span className="mb-2 inline-flex w-fit rounded-full bg-[#D71A27] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
          {chipFor(banner)}
        </span>
        <p className={`font-bold leading-tight ${mobile ? 'text-[18px]' : 'text-[24px]'}`}>{banner.title || 'Banner title'}</p>
        {banner.subtitle && <p className={`mt-1.5 opacity-90 ${mobile ? 'text-[12px]' : 'text-[14px]'}`}>{banner.subtitle}</p>}
        {banner.offerDetails && <p className="mt-1 text-[12px] font-semibold text-[#FF6B6B]">{banner.offerDetails}</p>}
        {couponCode && (
          <span className="mt-2 inline-flex w-fit rounded-[12px] border border-dashed border-white/70 px-2 py-0.5 font-mono text-[12px]">{couponCode}</span>
        )}
        <span className={`mt-3 inline-flex w-fit rounded-full bg-white font-semibold text-[#111827] ${mobile ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[14px]'}`}>
          {banner.buttonText || 'Button'}
        </span>
      </div>
    </div>
  );
}
