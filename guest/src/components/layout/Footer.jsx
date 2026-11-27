import { Link } from 'react-router-dom';
import Logo from '../common/Logo';

const COLUMNS = [
  {
    title: 'Stay',
    links: [
      { label: 'Explore homestays', to: '/explore' },
      { label: 'Search by date', to: '/search' },
      { label: 'My bookings', to: '/bookings' },
      { label: 'Saved stays', to: '/favorites' },
    ],
  },
  {
    title: 'Host',
    links: [
      { label: 'List your homestay', to: '/become-partner' },
      { label: 'Application status', to: '/become-partner/status' },
    ],
  },
  {
    title: 'phumdix.in',
    links: [
      { label: 'About Loktak', href: '#' },
      { label: 'Contact us', href: '#' },
      { label: 'Privacy policy', to: '/privacy' },
      { label: 'Terms of service', to: '/terms' },
    ],
  },
];

const linkClass = 'font-body-md text-[14px] text-inverse-on-surface/70 transition-colors hover:text-inverse-on-surface';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="hidden w-full bg-inverse-surface text-inverse-on-surface md:block">
      <div className="mx-auto max-w-container-max px-gutter pb-10 pt-20">
        <div className="grid grid-cols-12 gap-10 border-b border-inverse-on-surface/10 pb-14">
          <div className="col-span-5">
            <Logo tone="light" />
            <p className="mt-6 max-w-sm text-[26px] font-display font-bold leading-snug text-inverse-on-surface">
              Slow mornings on the <span className="text-primary-fixed">phumdis</span> of Loktak Lake.
            </p>
          </div>
          {COLUMNS.map((col, i) => (
            <div key={col.title} className={`col-span-2 ${i === 0 ? 'col-start-7' : ''}`}>
              <p className="mb-5 font-label-sm text-[11px] uppercase tracking-[0.18em] text-inverse-on-surface/50">{col.title}</p>
              <ul className="space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to ? (
                      <Link to={l.to} className={linkClass}>
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} className={linkClass}>
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between pt-8 font-body-md text-[13px] text-inverse-on-surface/50">
          <span>© {year} phumdix.in. All rights reserved.</span>
          <span>Loktak Lake · Manipur, India</span>
        </div>
      </div>
    </footer>
  );
}
