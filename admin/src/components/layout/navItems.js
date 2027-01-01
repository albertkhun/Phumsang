// Admin navigation, grouped by job: day-to-day operations, the homestays and
// the people on the platform, money, then the website and reports.
export const NAV_GROUPS = [
  {
    label: null,
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
      { to: '/bookings', label: 'Bookings', icon: 'receipt_long' },
      { to: '/applications', label: 'Partner applications', short: 'Applications', icon: 'how_to_reg' },
    ],
  },
  {
    label: 'Homestays and people',
    items: [
      { to: '/homestays', label: 'Homestays', icon: 'cottage' },
      { to: '/owners', label: 'Owners', icon: 'badge' },
      { to: '/customers', label: 'Customers', icon: 'group' },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: '/payments', label: 'Payments', icon: 'payments' },
      { to: '/subscriptions', label: 'Owner plans', icon: 'workspace_premium' },
      { to: '/coupons', label: 'Coupons', icon: 'sell' },
      { to: '/discounts', label: 'Discounts', icon: 'percent' },
    ],
  },
  {
    label: 'Website and reports',
    items: [
      { to: '/banners', label: 'Banners', icon: 'view_carousel' },
      { to: '/reports', label: 'Reports', icon: 'bar_chart' },
    ],
  },
];

export const ACCOUNT_ITEMS = [
  { to: '/notifications', label: 'Notifications', icon: 'notifications' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export const NAV_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), ...ACCOUNT_ITEMS];

// Fixed tabs in the mobile bottom bar; everything else is in the menu drawer.
export const MOBILE_TABS = [
  { to: '/dashboard', label: 'Home', icon: 'space_dashboard' },
  { to: '/bookings', label: 'Bookings', icon: 'receipt_long' },
  { to: '/applications', label: 'Applications', icon: 'how_to_reg' },
  { to: '/payments', label: 'Payments', icon: 'payments' },
];
