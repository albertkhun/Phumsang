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
    title: 'phumsang.in',
    links: [
      { label: 'About Loktak', href: '#' },
      { label: 'Contact us', href: '#' },
      { label: 'Privacy policy', to: '/privacy' },
      { label: 'Terms of service', to: '/terms' },
    ],
  },
];

// YumVR footer: gray-900, gray-300/400 text, white headings, brand hover.
const linkClass = 'font-body-md text-[14px] text-gray-400 transition-colors duration-150 hover:text-brand';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="hidden w-full bg-gray-900 text-gray-300 md:block">
      <div className="mx-auto max-w-container-max px-gutter pb-10 pt-20">
        <div className="grid grid-cols-12 gap-10 border-b border-gray-800 pb-14">
          <div className="col-span-5">
            <Logo tone="light" size="xl" tagline />
            <p className="mt-6 max-w-sm text-[26px] font-display font-bold leading-snug text-white">
              Discover beautiful places. <span className="text-brand-gradient-light">Experience nature.</span> Make memories.
            </p>
          </div>
          {COLUMNS.map((col, i) => (
            <div key={col.title} className={`col-span-2 ${i === 0 ? 'col-start-7' : ''}`}>
              <p className="mb-5 text-sm font-semibold text-white">{col.title}</p>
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
        <div className="flex items-center justify-between pt-8 font-body-md text-xs text-gray-500">
          <span>© {year} PHUMSANG. All rights reserved.</span>
          <span>Manipur, India</span>
        </div>
      </div>
    </footer>
  );
}