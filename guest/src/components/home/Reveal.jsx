import { m } from 'motion/react';

// Scroll-reveal helpers for the homepage, built on `motion`.
// Each element animates once, the first time it scrolls into view. With
// "reduce motion" switched on (MotionConfig reducedMotion="user" in Home),
// motion drops the movement and only the quick fade remains.

export const EASE_OUT = [0.22, 1, 0.36, 1];

export const staggerParent = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_OUT } },
};

// Fade + rise a single block.
export function Reveal({ as = 'div', delay = 0, y = 24, amount = 0.2, className, children, ...rest }) {
  const Comp = m[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.7, ease: EASE_OUT, delay }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

// Children wrapped in <StaggerItem> reveal one after another.
export function Stagger({ as = 'div', amount = 0.15, className, children, ...rest }) {
  const Comp = m[as];
  return (
    <Comp className={className} variants={staggerParent} initial="hidden" whileInView="show" viewport={{ once: true, amount }} {...rest}>
      {children}
    </Comp>
  );
}

export function StaggerItem({ as = 'div', className, children, ...rest }) {
  const Comp = m[as];
  return (
    <Comp className={className} variants={fadeUp} {...rest}>
      {children}
    </Comp>
  );
}
