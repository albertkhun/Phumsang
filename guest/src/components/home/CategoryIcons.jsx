// Line icons for the category strip, drawn as one set: 48×48 grid, 2.75
// stroke, colour taken from the text colour. Decorative, so hidden from
// screen readers; the label next to each icon names it.

function LineIcon({ children, ...props }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

// Two lines of water along the bottom of the icon.
function Waves() {
  return (
    <>
      <path d="M3 38.5q3.5-3 7 0t7 0t7 0t7 0t7 0t7 0" />
      <path d="M3 44q3.5-3 7 0t7 0t7 0t7 0t7 0t7 0" />
    </>
  );
}

export function FloatingHomestayIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M6 21 24 4l18 17" />
      <path d="M11 17v15.5M37 17v15.5" />
      <path d="M19.5 32.5V22h9v10.5" />
      <Waves />
    </LineIcon>
  );
}

export function LandHomestayIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M2.5 25 17 11l14.5 14" />
      <path d="M6.5 22v18.5h21V22" />
      <path d="M13 40.5V29h8v11.5" />
      <path d="M39.5 14c-3.6 4.2-6 8.6-6 12.4a6 6 0 0 0 12 0c0-3.8-2.4-8.2-6-12.4Z" fill="currentColor" />
      <path d="M39.5 30v10.5" />
    </LineIcon>
  );
}

export function ResortIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M25 14c-2.5 6-3.7 12-3.5 19M25 14c.8 6.5.9 12.5 1.5 19" />
      <path d="M25 14C20 9.5 12.5 10 8 17c6-2.5 11.5-2.5 17-3Z" />
      <path d="M25 14c5-4.5 12.5-4 17 3-6-2.5-11.5-2.5-17-3Z" />
      <path d="M25 14c-1-6-6-10-13-9 5 2 8.5 5.5 13 9Z" />
      <path d="M25 14c1-6 6-10 13-9-5 2-8.5 5.5-13 9Z" />
      <path d="M25 14c-5 1.5-9 5.5-9.5 12 3.5-4.5 7-7.5 9.5-12Z" />
      <path d="M25 14c5 1.5 9 5.5 9.5 12-3.5-4.5-7-7.5-9.5-12Z" />
      <Waves />
    </LineIcon>
  );
}

export function PicnicSpotIcon(props) {
  return (
    <LineIcon {...props}>
      <path d="M21.5 4 24 8l2.5-4" />
      <path d="M24 8 5.5 41M24 8l18.5 33" />
      <path d="M2.5 41h43" />
      <path d="M24 21c-1 8-3.5 15-7.5 20M24 21c1 8 3.5 15 7.5 20" />
    </LineIcon>
  );
}
