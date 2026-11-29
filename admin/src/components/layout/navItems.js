// Admin sidebar, in the order of the launch spec.
export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', short: 'Home' },
  { to: '/applications', label: 'Partner Applications', short: 'Applications' },
  { to: '/homestays', label: 'Homestay Management', short: 'Homestays' },
  { to: '/bookings', label: 'Booking Management', short: 'Bookings' },
  { to: '/payments', label: 'Payment Management', short: 'Payments' },
  { to: '/coupons', label: 'Discount Coupons', short: 'Coupons' },
  { to: '/banners', label: 'Banner Management', short: 'Banners' },
  { to: '/customers', label: 'Customer Management', short: 'Customers' },
  { to: '/owners', label: 'Owner Management', short: 'Owners' },
  { to: '/subscriptions', label: 'Owner Plans (Pro)', short: 'Plans' },
  { to: '/notifications', label: 'Notifications', short: 'Alerts' },
  { to: '/reports', label: 'Reports & Analytics', short: 'Reports' },
  { to: '/settings', label: 'Platform Settings', short: 'Settings' },
];

// Shown in the mobile bottom bar; everything else is under "More".
export const MOBILE_PRIMARY = ['/dashboard', '/bookings', '/applications', '/payments'];
