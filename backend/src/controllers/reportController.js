const asyncHandler = require('express-async-handler');
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { round2 } = require('../utils/bookingAmounts');
const { isValidDate, todayIST, startOfMonth } = require('../utils/dates');
const { sendReport } = require('../services/exportService');

// Business reports for admins (whole platform) and owners (their homestays).
// Reports cover bookings CONFIRMED in the chosen period (by confirmation
// date, India time).
//
// Totals are added up by MySQL and long lists are read in batches, so a report
// over many thousands of bookings never sits in memory as a whole: this
// process shares a small server with everyone who is booking.

// Default period: the last 12 months including this one.
const resolveRange = (query) => {
  const to = isValidDate(query.to) ? query.to : todayIST();
  let { from } = query;
  if (!isValidDate(from)) {
    const d = new Date(`${startOfMonth(to)}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 11);
    from = d.toISOString().slice(0, 10);
  }
  return { from, to };
};

// The bookings a report is about. scope: { range, ownerId? }
const FROM = `
  FROM bookings b
  JOIN homestays h ON h.id = b.homestay_id
 WHERE b.status IN ('confirmed', 'completed', 'cancelled')
   AND b.confirmed_at BETWEEN :start AND :end`;
const fromWhere = (scope) => `${FROM}${scope.ownerId ? ' AND h.owner_id = :ownerId' : ''}`;

// An instant as MySQL stores it (UTC). Sequelize would write a Date in a raw
// query's replacements in this machine's own timezone.
const utc = (when) => new Date(when).toISOString().slice(0, 19).replace('T', ' ');

const select = (sql, scope, extra = {}) =>
  sequelize.query(sql, {
    type: QueryTypes.SELECT,
    replacements: {
      start: utc(`${scope.range.from}T00:00:00+05:30`),
      end: utc(`${scope.range.to}T23:59:59+05:30`),
      ...(scope.ownerId ? { ownerId: scope.ownerId } : {}),
      ...extra,
    },
  });

// Same rules as computeBookingAmounts (utils/bookingAmounts).
const PAYABLE = 'GREATEST(b.total_amount - b.discount_amount, 0)';
const REMAINING = 'GREATEST(b.total_amount - b.discount_amount - b.advance_amount, 0)';
const FEE = '(b.platform_fee + b.platform_fee_gst)';
const ONLINE_ADVANCE = "IF(b.source = 'online' AND b.payment_status = 'paid', b.advance_amount, 0)";
const LIVE = "b.status <> 'cancelled'";

const sum = (rows, key) => round2(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0));

// One small row per month × source × live/cancelled × payout state × coupon
// funder: every total on the page is a sum over some of these.
const loadTotals = async (scope) =>
  (
    await select(
      `SELECT DATE_FORMAT(b.confirmed_at + INTERVAL 330 MINUTE, '%Y-%m') AS month, b.source, ${LIVE} AS live,
              b.payout_status AS payoutStatus, b.discount_funded_by AS fundedBy,
              COUNT(*) AS bookings, SUM(${PAYABLE}) AS payable, SUM(b.discount_amount) AS discount,
              SUM(${ONLINE_ADVANCE}) AS advanceOnline, SUM(b.advance_amount) AS advance, SUM(${REMAINING}) AS remaining,
              SUM(${FEE}) AS fees, SUM(b.owner_payout_amount) AS payout, SUM(b.guest_count) AS guests
         ${fromWhere(scope)}
        GROUP BY month, b.source, live, b.payout_status, b.discount_funded_by`,
      scope
    )
  ).map((r) => ({ ...r, live: !!Number(r.live) }));

const monthsBetween = (from, to) => {
  const out = [];
  const d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
  const end = to.slice(0, 7);
  while (d.toISOString().slice(0, 7) <= end) {
    out.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return out;
};

// ── Long lists ──────────────────────────────────────────────────────────────

// Rows shown on screen; Excel and PDF get everything.
const SCREEN_ROWS = 200;
const BATCH = 1000;

const bookingRows = async (scope, extraWhere, after, limit) => {
  const rows = await select(
    `SELECT b.id, b.booking_id AS bookingId, b.confirmed_at AS confirmedAt, h.title AS homestay,
            COALESCE(NULLIF(g.full_name, ''), b.guest_name) AS customer, b.contact_phone AS phone,
            b.source, COALESCE(b.channel, '') AS channel, b.status, b.guest_count AS guests,
            b.total_amount AS totalAmount, b.discount_amount AS discountAmount, b.discount_funded_by AS discountFundedBy,
            b.coupon_code AS couponCode, b.advance_amount AS advancePaid, ${REMAINING} AS remainingAmount, ${FEE} AS feeTotal,
            b.owner_payout_amount AS ownerPayout, b.payout_status AS payoutStatus, b.payout_paid_at AS payoutPaidAt,
            COALESCE(b.payout_reference, '') AS payoutReference
       ${fromWhere(scope).replace('FROM bookings b', 'FROM bookings b\n  LEFT JOIN users g ON g.id = b.guest_id')}
        ${extraWhere ? `AND ${extraWhere}` : ''}
        ${after ? 'AND (b.confirmed_at < :at OR (b.confirmed_at = :at AND b.id < :id))' : ''}
      ORDER BY b.confirmed_at DESC, b.id DESC
      LIMIT ${Number(limit)}`,
    scope,
    after ? { at: utc(after.confirmedAt), id: after.id } : {}
  );
  if (!rows.length) return rows;
  const slots = await sequelize.query(
    'SELECT booking_id AS bookingId, date, period FROM booking_slots WHERE booking_id IN (:ids) ORDER BY date, period',
    { type: QueryTypes.SELECT, replacements: { ids: rows.map((r) => r.id) } }
  );
  const byBooking = new Map();
  slots.forEach((s) => byBooking.set(s.bookingId, [...(byBooking.get(s.bookingId) || []), `${String(s.date)} ${s.period}`]));
  return rows.map((r) => ({ ...r, slotsText: (byBooking.get(r.id) || []).join(', ') }));
};

// A section listing bookings, newest first: `rows` for the screen, `total` in
// all, and `batches()` for exports.
const bookingSection = async (scope, { where = '', total, map = (r) => r, ...section }) => {
  const cut = (r) => {
    const mapped = map(r);
    return Object.fromEntries(section.columns.map((c) => [c.key, mapped[c.key]]));
  };
  return {
    ...section,
    total,
    rows: (await bookingRows(scope, where, null, SCREEN_ROWS)).map(cut),
    async *batches() {
      let last = null;
      for (;;) {
        // eslint-disable-next-line no-await-in-loop
        const rows = await bookingRows(scope, where, last, BATCH);
        if (rows.length) yield rows.map(cut);
        if (rows.length < BATCH) return;
        last = rows[rows.length - 1];
      }
    },
  };
};

// A section whose rows are already in memory (one per homestay, owner or
// customer): shortened on screen only.
const listSection = (section) => ({
  ...section,
  total: section.rows.length,
  rows: section.rows.slice(0, SCREEN_ROWS),
  async *batches() {
    yield section.rows;
  },
});

const customersSection = async (scope) => {
  const rows = await select(
    // The name and phone of the latest booking, one row per account (or per
    // phone number for guests without one). Offline bookings without a phone
    // number can't be told apart, so they are left out.
    `SELECT x.customer, x.phone, x.guestId IS NOT NULL AS hasAccount, t.bookings, t.value, t.last
       FROM (SELECT COALESCE(b.guest_id, CONCAT('phone:', b.contact_phone)) AS k, COUNT(*) AS bookings,
                    SUM(${PAYABLE}) AS value, MAX(b.confirmed_at) AS last,
                    SUBSTRING_INDEX(GROUP_CONCAT(b.id ORDER BY b.confirmed_at DESC, b.id DESC), ',', 1) AS lastId
               ${fromWhere(scope)} AND ${LIVE} AND (b.guest_id IS NOT NULL OR b.contact_phone <> '')
              GROUP BY k) t
       JOIN (SELECT b.id, b.guest_id AS guestId, b.contact_phone AS phone, COALESCE(NULLIF(g.full_name, ''), b.guest_name) AS customer
               FROM bookings b LEFT JOIN users g ON g.id = b.guest_id) x ON x.id = t.lastId
      ORDER BY t.bookings DESC, t.value DESC, t.last DESC`,
    scope
  );
  return listSection({
    key: 'customers',
    title: 'Customers',
    columns: [
      { header: 'Customer', key: 'customer', width: 18 },
      { header: 'Phone', key: 'phone', width: 13 },
      { header: 'Account', key: 'account', width: 8 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Last booking', key: 'last', type: 'date', width: 11 },
    ],
    rows: rows.map((r) => ({
      customer: r.customer,
      phone: r.phone,
      account: Number(r.hasAccount) ? 'Yes' : 'No',
      bookings: Number(r.bookings),
      value: round2(r.value),
      last: r.last,
    })),
  });
};

const periodLabel = (range) => `Bookings confirmed ${range.from} to ${range.to}`;

const monthlySection = (title, range, live) => ({
  key: 'monthly',
  title,
  columns: [
    { header: 'Month', key: 'month', width: 9 },
    { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
    { header: 'Online', key: 'online', type: 'number', width: 7 },
    { header: 'Offline', key: 'offline', type: 'number', width: 7 },
    { header: 'Booking value', key: 'value', type: 'money', width: 12 },
    { header: 'Guests', key: 'guests', type: 'number', width: 7 },
  ],
  rows: monthsBetween(range.from, range.to).map((month) => {
    const g = live.filter((r) => r.month === month);
    return {
      month,
      bookings: sum(g, 'bookings'),
      online: sum(g.filter((r) => r.source === 'online'), 'bookings'),
      offline: sum(g.filter((r) => r.source === 'offline'), 'bookings'),
      value: sum(g, 'payable'),
      guests: sum(g, 'guests'),
    };
  }),
});

// ── Admin ──────────────────────────────────────────────────────────────────

const buildAdminReport = async (range) => {
  const scope = { range };
  const [all, homestays, owners, periods, customers] = await Promise.all([
    loadTotals(scope),
    select(
      `SELECT MAX(h.title) AS homestay, MAX(o.full_name) AS owner, COUNT(*) AS bookings,
              SUM(b.source = 'online') AS online, SUM(b.source = 'offline') AS offline,
              SUM(${PAYABLE}) AS value, SUM(${ONLINE_ADVANCE}) AS advance
         ${FROM.replace('JOIN homestays h ON h.id = b.homestay_id', 'JOIN homestays h ON h.id = b.homestay_id\n  JOIN users o ON o.id = h.owner_id')} AND ${LIVE}
        GROUP BY h.id ORDER BY bookings DESC, value DESC`,
      scope
    ),
    select(
      `SELECT MAX(o.full_name) AS owner, MAX(o.phone) AS phone, MAX(o.plan) AS plan, COUNT(*) AS bookings, SUM(${PAYABLE}) AS value,
              SUM(IF(b.payout_status = 'pending', b.owner_payout_amount, 0)) AS pending,
              SUM(IF(b.payout_status = 'paid', b.owner_payout_amount, 0)) AS paid
         ${FROM.replace('JOIN homestays h ON h.id = b.homestay_id', 'JOIN homestays h ON h.id = b.homestay_id\n  JOIN users o ON o.id = h.owner_id')} AND ${LIVE}
        GROUP BY o.id ORDER BY bookings DESC, value DESC`,
      scope
    ),
    select(
      `SELECT s.period, COUNT(*) AS slots
         ${FROM.replace('FROM bookings b', 'FROM bookings b\n  JOIN booking_slots s ON s.booking_id = b.id')} AND ${LIVE}
        GROUP BY s.period`,
      scope
    ),
    customersSection(scope),
  ]);

  const live = all.filter((r) => r.live);
  const online = live.filter((r) => r.source === 'online');
  const offline = live.filter((r) => r.source === 'offline');
  const liveCount = sum(live, 'bookings');

  const summary = [
    { label: 'Bookings', value: liveCount, type: 'number' },
    { label: 'Online bookings', value: sum(online, 'bookings'), type: 'number' },
    { label: 'Offline bookings', value: sum(offline, 'bookings'), type: 'number' },
    { label: 'Cancelled', value: sum(all, 'bookings') - liveCount, type: 'number' },
    { label: 'Booking value (after discounts)', value: sum(live, 'payable'), type: 'money' },
    { label: 'Coupon discounts', value: sum(live, 'discount'), type: 'money' },
    { label: 'Advance collected online', value: sum(all, 'advanceOnline'), type: 'money' },
    { label: 'Platform fees (incl. GST)', value: sum(online, 'fees'), type: 'money' },
    { label: 'Owner payouts pending', value: sum(online.filter((r) => r.payoutStatus === 'pending'), 'payout'), type: 'money' },
    { label: 'Owner payouts paid', value: sum(online.filter((r) => r.payoutStatus === 'paid'), 'payout'), type: 'money' },
    { label: 'Guests hosted', value: sum(live, 'guests'), type: 'number' },
  ];

  const advance = {
    key: 'advance',
    title: 'Advance collection',
    columns: [
      { header: 'Month', key: 'month', width: 9 },
      { header: 'Advance collected', key: 'collected', type: 'money', width: 13 },
      { header: 'Platform fee + GST', key: 'fees', type: 'money', width: 13 },
      { header: 'Phumsang-funded discounts', key: 'funded', type: 'money', width: 15 },
      { header: 'Owner payouts', key: 'payouts', type: 'money', width: 12 },
      { header: 'Payouts pending', key: 'pending', type: 'money', width: 12 },
    ],
    rows: monthsBetween(range.from, range.to).map((month) => {
      const g = all.filter((r) => r.month === month && r.source === 'online');
      const liveG = g.filter((r) => r.live);
      return {
        month,
        collected: sum(g, 'advanceOnline'),
        fees: sum(liveG, 'fees'),
        funded: sum(liveG.filter((r) => r.fundedBy === 'platform'), 'discount'),
        payouts: sum(liveG, 'payout'),
        pending: sum(liveG.filter((r) => r.payoutStatus === 'pending'), 'payout'),
      };
    }),
  };

  const numbers = (r, keys) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, round2(r[k])])) });

  const byHomestay = listSection({
    key: 'homestays',
    title: 'Homestay-wise bookings',
    columns: [
      { header: 'Homestay', key: 'homestay', width: 18 },
      { header: 'Owner', key: 'owner', width: 14 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Online', key: 'online', type: 'number', width: 7 },
      { header: 'Offline', key: 'offline', type: 'number', width: 7 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Advance collected', key: 'advance', type: 'money', width: 12 },
    ],
    rows: homestays.map((r) => numbers(r, ['bookings', 'online', 'offline', 'value', 'advance'])),
  });

  const byOwner = listSection({
    key: 'owners',
    title: 'Owner-wise bookings',
    columns: [
      { header: 'Owner', key: 'owner', width: 16 },
      { header: 'Phone', key: 'phone', width: 13 },
      { header: 'Plan', key: 'plan', width: 6 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Payouts pending', key: 'pending', type: 'money', width: 12 },
      { header: 'Payouts paid', key: 'paid', type: 'money', width: 12 },
    ],
    rows: owners.map((r) => ({ ...numbers(r, ['bookings', 'value', 'pending', 'paid']), plan: r.plan === 'pro' ? 'Pro' : 'Basic' })),
  });

  const share = (n, total) => (total ? `${Math.round((n / total) * 100)}%` : '0%');

  const onlineVsOffline = {
    key: 'sources',
    title: 'Online vs offline bookings',
    columns: [
      { header: 'Source', key: 'source', width: 14 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Share', key: 'share', width: 7 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Guests', key: 'guests', type: 'number', width: 7 },
    ],
    rows: [
      ['Online (PayU)', online],
      ['Offline (owner)', offline],
    ].map(([source, g]) => ({
      source,
      bookings: sum(g, 'bookings'),
      share: share(sum(g, 'bookings'), liveCount),
      value: sum(g, 'payable'),
      guests: sum(g, 'guests'),
    })),
  };

  const slotCount = sum(periods, 'slots');
  const dayVsNight = {
    key: 'periods',
    title: 'Day vs night bookings',
    columns: [
      { header: 'Stay type', key: 'period', width: 12 },
      { header: 'Slots booked', key: 'slots', type: 'number', width: 10 },
      { header: 'Share', key: 'share', width: 7 },
    ],
    rows: ['day', 'night'].map((p) => {
      const n = sum(periods.filter((r) => r.period === p), 'slots');
      return { period: p === 'day' ? 'Day stay' : 'Night stay', slots: n, share: share(n, slotCount) };
    }),
  };

  const bookings = await bookingSection(scope, {
    key: 'bookings',
    title: 'Booking report',
    total: sum(all, 'bookings'),
    columns: [
      { header: 'Booking ID', key: 'bookingId', width: 20 },
      { header: 'Confirmed', key: 'confirmedAt', type: 'datetime', width: 13 },
      { header: 'Stay', key: 'slotsText', width: 16 },
      { header: 'Homestay', key: 'homestay', width: 14 },
      { header: 'Customer', key: 'customer', width: 13 },
      { header: 'Phone', key: 'phone', width: 12 },
      { header: 'Source', key: 'source', width: 7 },
      { header: 'Status', key: 'status', width: 9 },
      { header: 'Guests', key: 'guests', type: 'number', width: 6 },
      { header: 'Total', key: 'totalAmount', type: 'money', width: 9 },
      { header: 'Discount', key: 'discountAmount', type: 'money', width: 8 },
      { header: 'Advance', key: 'advancePaid', type: 'money', width: 8 },
      { header: 'Remaining', key: 'remainingAmount', type: 'money', width: 9 },
    ],
  });

  return {
    title: 'Platform report',
    subtitle: periodLabel(range),
    range,
    summary,
    sections: [
      monthlySection('Monthly booking trends', range, live), advance, onlineVsOffline, dayVsNight, byHomestay, byOwner, customers, bookings,
    ],
  };
};

// @route GET /api/admin/reports?from=&to=&format=xlsx|pdf
// @access Private (admin)
const getAdminReport = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);
  const report = await buildAdminReport(range);
  return sendReport(res, report, req.query.format, `phumsang-report-${range.from}-to-${range.to}`);
});

// ── Owner ──────────────────────────────────────────────────────────────────

const buildOwnerReport = async (ownerId, range) => {
  const scope = { range, ownerId };
  const [all, customers] = await Promise.all([loadTotals(scope), customersSection(scope)]);
  const live = all.filter((r) => r.live);
  const online = live.filter((r) => r.source === 'online');
  const offline = live.filter((r) => r.source === 'offline');
  const liveCount = sum(live, 'bookings');

  const summary = [
    { label: 'Bookings', value: liveCount, type: 'number' },
    { label: 'Online bookings', value: sum(online, 'bookings'), type: 'number' },
    { label: 'Offline bookings', value: sum(offline, 'bookings'), type: 'number' },
    { label: 'Cancelled', value: sum(all, 'bookings') - liveCount, type: 'number' },
    { label: 'Booking value (after discounts)', value: sum(live, 'payable'), type: 'money' },
    { label: 'To collect at homestay', value: sum(live, 'remaining'), type: 'money' },
    { label: 'Advance received offline', value: sum(offline, 'advance'), type: 'money' },
    { label: 'Payout due from Phumsang', value: sum(online.filter((r) => r.payoutStatus === 'pending'), 'payout'), type: 'money' },
    { label: 'Payout received from Phumsang', value: sum(online.filter((r) => r.payoutStatus === 'paid'), 'payout'), type: 'money' },
    { label: 'Guests hosted', value: sum(live, 'guests'), type: 'number' },
  ];

  const [bookings, payments, offlineSection] = await Promise.all([
    bookingSection(scope, {
      key: 'bookings',
      title: 'Booking report',
      total: sum(all, 'bookings'),
      columns: [
        { header: 'Booking ID', key: 'bookingId', width: 20 },
        { header: 'Stay', key: 'slotsText', width: 16 },
        { header: 'Homestay', key: 'homestay', width: 14 },
        { header: 'Customer', key: 'customer', width: 13 },
        { header: 'Phone', key: 'phone', width: 12 },
        { header: 'Source', key: 'source', width: 7 },
        { header: 'Status', key: 'status', width: 9 },
        { header: 'Guests', key: 'guests', type: 'number', width: 6 },
        { header: 'Total', key: 'totalAmount', type: 'money', width: 9 },
        { header: 'Discount', key: 'discountAmount', type: 'money', width: 8 },
        { header: 'Advance', key: 'advancePaid', type: 'money', width: 8 },
        { header: 'To collect', key: 'remainingAmount', type: 'money', width: 9 },
      ],
    }),
    bookingSection(scope, {
      key: 'payments',
      title: 'Payments & payouts (online bookings)',
      where: `${LIVE} AND b.source = 'online'`,
      total: sum(online, 'bookings'),
      columns: [
        { header: 'Booking ID', key: 'bookingId', width: 20 },
        { header: 'Confirmed', key: 'confirmedAt', type: 'datetime', width: 13 },
        { header: 'Advance paid online', key: 'advancePaid', type: 'money', width: 11 },
        { header: 'Platform fee + GST', key: 'feeTotal', type: 'money', width: 11 },
        { header: 'Coupon', key: 'couponText', width: 14 },
        { header: 'Payout to you', key: 'ownerPayout', type: 'money', width: 10 },
        { header: 'Payout status', key: 'payoutStatus', width: 9 },
        { header: 'Paid on', key: 'payoutPaidAt', type: 'date', width: 9 },
        { header: 'Reference', key: 'payoutReference', width: 12 },
      ],
      map: (r) => ({
        ...r,
        couponText: Number(r.discountAmount)
          ? `${r.couponCode || ''} −${r.discountAmount} (${r.discountFundedBy === 'platform' ? 'Phumsang' : 'you'})`
          : '',
      }),
    }),
    bookingSection(scope, {
      key: 'offline',
      title: 'Offline bookings',
      where: `${LIVE} AND b.source = 'offline'`,
      total: sum(offline, 'bookings'),
      columns: [
        { header: 'Booking ID', key: 'bookingId', width: 20 },
        { header: 'Stay', key: 'slotsText', width: 16 },
        { header: 'Customer', key: 'customer', width: 13 },
        { header: 'Phone', key: 'phone', width: 12 },
        { header: 'Channel', key: 'channel', width: 9 },
        { header: 'Guests', key: 'guests', type: 'number', width: 6 },
        { header: 'Total', key: 'totalAmount', type: 'money', width: 9 },
        { header: 'Advance received', key: 'advancePaid', type: 'money', width: 10 },
        { header: 'To collect', key: 'remainingAmount', type: 'money', width: 9 },
      ],
    }),
  ]);

  return {
    title: 'Owner report',
    subtitle: periodLabel(range),
    range,
    summary,
    sections: [monthlySection('Monthly bookings', range, live), bookings, payments, customers, offlineSection],
  };
};

// @route GET /api/owner/reports?from=&to=&format=xlsx|pdf
// @access Private (owner)
const getOwnerReport = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);
  const report = await buildOwnerReport(req.user.id, range);
  return sendReport(res, report, req.query.format, `phumsang-owner-report-${range.from}-to-${range.to}`);
});

module.exports = { getAdminReport, getOwnerReport };
