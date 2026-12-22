import { useRef } from 'react';
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Reveal, Stagger, StaggerItem } from './Reveal';

// "How booking works" — three steps that reveal in turn while a connecting
// line draws itself as the section scrolls through the viewport
// (horizontal on desktop, vertical on mobile).
export default function HowItWorks({ advance }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 55%'] });
  const progress = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0, 1]);

  const steps = [
    {
      icon: 'explore',
      title: 'Discover your destination',
      text: 'Browse stays and nature spots, from Loktak Lake to quiet retreats, and pick the one for you.',
    },
    {
      icon: 'lock',
      title: 'Choose and book',
      text:
        advance > 0
          ? `Pick your date and a day or night stay, then confirm with a secure ₹${advance.toLocaleString('en-IN')} online advance. No login needed.`
          : 'Pick your date and a day or night stay, then confirm with a small, secure online advance. No login needed.',
    },
    {
      icon: 'sailing',
      title: 'Enjoy your experience',
      text: 'Pay the rest on arrival and enjoy your time close to nature. Have a coupon? It comes off this part.',
    },
  ];

  return (
    <section className="mx-auto max-w-container-max px-margin-mobile py-12 md:px-gutter md:py-section-padding">
      <Reveal className="mb-12 max-w-2xl md:mb-16">
        <p className="eyebrow mb-4">How booking works</p>
        <h2 className="font-headline-md text-[32px] font-bold leading-[1.1] tracking-[-0.02em] text-on-surface md:text-[48px]">
          Your next getaway <span className="text-primary">in three simple steps</span>
        </h2>
      </Reveal>

      <div ref={ref} className="relative">
        {/* Track + animated line (desktop: across the step icons) */}
        <div className="absolute left-0 right-0 top-7 hidden h-px bg-outline-variant md:block" aria-hidden="true">
          <m.div style={{ scaleX: progress }} className="h-full origin-left bg-tertiary" />
        </div>
        {/* Mobile: down the left edge */}
        <div className="absolute bottom-7 left-7 top-7 w-px bg-outline-variant md:hidden" aria-hidden="true">
          <m.div style={{ scaleY: progress }} className="h-full w-full origin-top bg-tertiary" />
        </div>

        <Stagger as="ol" amount={0.3} className="relative grid gap-8 md:grid-cols-3 md:gap-6">
          {steps.map((step, i) => (
            <StaggerItem as="li" key={step.icon} className="flex gap-5 md:flex-col">
              <span className="relative z-10 flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-bright text-primary ring-8 ring-background">
                <span className="material-symbols-outlined text-[24px]">{step.icon}</span>
              </span>
              <div className="pt-1 md:max-w-xs md:pt-6">
                <p className="mb-2 text-[15px] text-tertiary font-bold">Step {String(i + 1).padStart(2, '0')}</p>
                <h3 className="mb-2 font-headline-md text-[22px] font-bold leading-snug text-on-surface">{step.title}</h3>
                <p className="font-body-md text-[15px] text-on-surface-variant md:text-body-md">{step.text}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
