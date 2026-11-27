import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from '../layout/Header';
import Footer from '../layout/Footer';
import BottomNav from '../layout/BottomNav';
import { PageHeader } from '../common/PageBits';
import { LEGAL } from '../../utils/legal';

// Shared layout for the Terms and Privacy pages: title, a sticky list of
// sections on desktop, and the sections themselves.
// `sections` = [{ id, title, body }] where body is JSX.
export default function LegalPage({ eyebrow, title, intro, sections, related }) {
  // Open at the top, or at the linked section (e.g. /terms#cancellations).
  const { hash } = useLocation();
  useEffect(() => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader eyebrow={eyebrow} title={title} text={`Last updated ${LEGAL.lastUpdated}`} />

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <nav aria-label="Sections" className="hidden lg:col-span-3 lg:block">
              <ol className="sticky top-28 space-y-2 border-l border-outline-variant pl-5 font-body-md text-[14px]">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-on-surface-variant transition-colors hover:text-primary">
                      {i + 1}. {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <article className="legal-prose max-w-3xl lg:col-span-9">
              {intro && <div className="mb-10 text-[17px]">{intro}</div>}

              {sections.map((s, i) => (
                <section key={s.id} id={s.id} className="mb-10 scroll-mt-28">
                  <h2 className="mb-4 font-headline-md text-[22px] font-bold text-on-surface md:text-[26px]">
                    {i + 1}. {s.title}
                  </h2>
                  {s.body}
                </section>
              ))}

              {related && (
                <p className="mt-12 border-t border-outline-variant pt-6 text-[14px]">
                  See also our <Link to={related.to}>{related.label}</Link>.
                </p>
              )}
            </article>
          </div>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
