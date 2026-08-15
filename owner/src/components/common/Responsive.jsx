import useIsMobile from '../../hooks/useIsMobile';

// Usage in a page's index file:
//   export default function Home() {
//     return <Responsive mobile={HomeMobile} desktop={HomeDesktop} />;
//   }
// Keeps the "detect screen size, render dedicated component" rule in one
// place instead of repeating the hook + ternary on every page.
export default function Responsive({ mobile: Mobile, desktop: Desktop, ...props }) {
  const isMobile = useIsMobile();
  const Component = isMobile ? Mobile : Desktop;
  return <Component {...props} />;
}
