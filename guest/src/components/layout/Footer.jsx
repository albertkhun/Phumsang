import Logo from '../common/Logo';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="hidden md:block w-full bg-surface-container border-t border-outline-variant">
      <div className="max-w-container-max mx-auto px-margin-mobile md:px-gutter py-section-padding flex flex-col md:flex-row justify-between items-center gap-6 md:gap-4">
        <Logo className="h-7" />
        <div className="flex flex-wrap justify-center gap-6">
          <a className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors" href="#">
            Privacy Policy
          </a>
          <a className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors" href="#">
            Terms of Service
          </a>
          <a className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors" href="#">
            Contact Us
          </a>
          <a className="font-body-md text-body-md text-on-surface-variant hover:text-primary transition-colors" href="#">
            About Loktak
          </a>
        </div>
        <div className="font-body-md text-body-md text-on-surface-variant whitespace-nowrap">
          © {year} PhumdhiX. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
