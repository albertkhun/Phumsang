// Owner portal navigation, grouped by what the owner is doing:
// running today's stays, looking after the listing, and looking back.
export const NAV_GROUPS = [
  {
    label: null,
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'space_dashboard' },
      { to: '/check-in', label: 'Check in guest', icon: 'qr_code_scanner' },
      { to: '/calendar', label: 'Calendar', icon: 'calendar_month' },
      { to: '/bookings', label: 'Bookings', icon: 'receipt_long', end: true },
      { to: '/bookings/new', label: 'Add manual booking', icon: 'edit_calendar' },
    ],
  },
  {
    label: 'Listing',
    items: [
      { to: '/homestays', label: 'My homestays', icon: 'cottage' },
      { to: '/pricing', label: 'Pricing & capacity', icon: 'sell' },
      { to: '/discounts', label: 'Discounts', icon: 'percent' },
      { to: '/share', label: 'Share link & QR', icon: 'qr_code_2' },
    ],
  },
  {
    label: 'Records',
    items: [
      { to: '/customers', label: 'Customers', icon: 'group', pro: true },
      { to: '/history', label: 'Booking history', icon: 'history' },
      { to: '/reports', label: 'Reports', icon: 'bar_chart', pro: true },
    ],
  },
];

// `pro: true` items show a small PRO tag for owners on Basic.
export const ACCOUNT_ITEMS = [
  { to: '/plan', label: 'Plan & billing', icon: 'workspace_premium' },
  { to: '/notifications', label: 'Notifications', icon: 'notifications' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
  { to: '/support', label: 'Help & support', icon: 'help' },
];

export const NAV_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), ...ACCOUNT_ITEMS];