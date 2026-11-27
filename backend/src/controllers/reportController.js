const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { Booking, Homestay, User } = require('../models');
const { include } = require('../services/bookingService');
const { computeBookingAmounts, round2 } = require('../utils/bookingAmounts');
const { sendReport } = require('../services/exportService');

// Business reports for admins (whole platform) and owners (their homestays).
// Reports cover bookings CONFIRMED in the chosen period (by confirmation date).

const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const todayStr = () => new Date().toISOString().slice(0, 10);

// Default period: the last 12 months including this one.
const resolveRange = (query) => {
  const to = isDate(query.to) ? query.to : todayStr();
  let from = query.from;
  if (!isDate(from)) {
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 11, 1);
    from = d.toISOString().slice(0, 10);
  }
  return { from, to };
};

const loadBookings = (range, extraWhere = {}) =>
  Booking.findAll({
    where: {
      ...extraWhere,
      status: ['confirmed', 'completed', 'cancelled'],
      confirmedAt: { [Op.between]: [new Date(`${range.from}T00:00:00Z`), new Date(`${range.to}T23:59:59.999Z`)] },
    },
    include: [
      include.slots,
      include.guest(['id', 'fullName', 'phone']),
      include.homestay(
        ['id', 'title', 'ownerId', 'dayPrice', 'nightPrice'],
        [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone', 'plan'] }]
      ),
    ],
    order: [['confirmedAt', 'ASC']],
  });

// Flattens a booking for report rows.
const row = (b) => {
  const json = b.toJSON();
  const a = computeBookingAmounts(json, json.homestay);
  const live = b.status !== 'cancelled';
  return {
    live,
    bookingId: b.bookingId,
    confirmedAt: b.confirmedAt,
    month: (b.confirmedAt || b.createdAt).toISOString().slice(0, 7),
    stayDate: (json.slots[0] || {}).date,
    slotsText: json.slots.map((s) => `${s.date} ${s.period}`).join(', '),
    customer: json.guest.fullName || b.guestName,
    phone: b.contactPhone,
    customerKey: b.guestId || `phone:${b.contactPhone}`,
    hasAccount: !!b.guestId,
    homestay: (json.homestay && json.homestay.title) || '',
    homestayId: b.homestayId,
    owner: (json.homestay && json.homestay.owner && json.homestay.owner.fullName) || '',
    ownerPhone: (json.homestay && json.homestay.owner && json.homestay.owner.phone) || '',
    ownerPlan: (json.homestay && json.homestay.owner && json.homestay.owner.plan) || '',
    ownerId: json.homestay && json.homestay.ownerId,
    source: b.source,
    channel: b.channel || '',
    status: b.status,
    guests: b.guestCount,
    slots: json.slots,
    ...a,
    advanceOnline: b.source === 'online' && b.paymentStatus === 'paid' ? a.advancePaid : 0,
    feeTotal: round2(Number(b.platformFee) + Number(b.platformFeeGst)),
    payoutStatus: b.payoutStatus,
    payoutPaidAt: b.payoutPaidAt,
    payoutMethod: b.payoutMethod || '',
    payoutReference: b.payoutReference || '',
  };
};

const sum = (rows, key) => round2(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0));

const groupBy = (rows, keyFn) => {
  const map = new Map();
  rows.forEach((r) => {
    const k = keyFn(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  });
  return map;
};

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

const customersSection = (rows) => {
  const groups = groupBy(rows, (r) => r.customerKey);
  return {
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
    rows: [...groups.values()]
      .map((g) => ({
        customer: g[g.length - 1].customer,
        phone: g[0].phone,
        account: g[0].hasAccount ? 'Yes' : 'No',
        bookings: g.length,
        value: sum(g, 'payableAmount'),
        last: g[g.length - 1].confirmedAt,
      }))
      .sort((a, b) => b.bookings - a.bookings || b.value - a.value),
  };
};

const periodLabel = (range) => `Bookings confirmed ${range.from} to ${range.to}`;

// ── Admin ──────────────────────────────────────────────────────────────────

const buildAdminReport = async (range) => {
  const all = (await loadBookings(range)).map(row);
  const live = all.filter((r) => r.live);
  const online = live.filter((r) => r.source === 'online');
  const offline = live.filter((r) => r.source === 'offline');

  const summary = [
    { label: 'Bookings', value: live.length, type: 'number' },
    { label: 'Online bookings', value: online.length, type: 'number' },
    { label: 'Offline bookings', value: offline.length, type: 'number' },
    { label: 'Cancelled', value: all.length - live.length, type: 'number' },
    { label: 'Booking value (after discounts)', value: sum(live, 'payableAmount'), type: 'money' },
    { label: 'Coupon discounts', value: sum(live, 'discountAmount'), type: 'money' },
    { label: 'Advance collected online', value: sum(all, 'advanceOnline'), type: 'money' },
    { label: 'Platform fees (incl. GST)', value: sum(online, 'feeTotal'), type: 'money' },
    { label: 'Owner payouts pending', value: sum(online.filter((r) => r.payoutStatus === 'pending'), 'ownerPayout'), type: 'money' },
    { label: 'Owner payouts paid', value: sum(online.filter((r) => r.payoutStatus === 'paid'), 'ownerPayout'), type: 'money' },
    { label: 'Guests hosted', value: sum(live, 'guests'), type: 'number' },
  ];

  const byMonth = groupBy(live, (r) => r.month);
  const allByMonth = groupBy(all, (r) => r.month);
  const monthly = {
    key: 'monthly',
    title: 'Monthly booking trends',
    columns: [
      { header: 'Month', key: 'month', width: 9 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Online', key: 'online', type: 'number', width: 7 },
      { header: 'Offline', key: 'offline', type: 'number', width: 7 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Guests', key: 'guests', type: 'number', width: 7 },
    ],
    rows: monthsBetween(range.from, range.to).map((m) => {
      const g = byMonth.get(m) || [];
      return {
        month: m,
        bookings: g.length,
        online: g.filter((r) => r.source === 'online').length,
        offline: g.filter((r) => r.source === 'offline').length,
        value: sum(g, 'payableAmount'),
        guests: sum(g, 'guests'),
      };
    }),
  };

  const advance = {
    key: 'advance',
    title: 'Advance collection',
    columns: [
      { header: 'Month', key: 'month', width: 9 },
      { header: 'Advance collected', key: 'collected', type: 'money', width: 13 },
      { header: 'Platform fee + GST', key: 'fees', type: 'money', width: 13 },
      { header: 'PhumdhiX-funded discounts', key: 'funded', type: 'money', width: 15 },
      { header: 'Owner payouts', key: 'payouts', type: 'money', width: 12 },
      { header: 'Payouts pending', key: 'pending', type: 'money', width: 12 },
    ],
    rows: monthsBetween(range.from, range.to).map((m) => {
      const g = (allByMonth.get(m) || []).filter((r) => r.source === 'online');
      const liveG = g.filter((r) => r.live);
      return {
        month: m,
        collected: sum(g, 'advanceOnline'),
        fees: sum(liveG, 'feeTotal'),
        funded: sum(liveG.filter((r) => r.discountFundedBy === 'platform'), 'discountAmount'),
        payouts: sum(liveG, 'ownerPayout'),
        pending: sum(liveG.filter((r) => r.payoutStatus === 'pending'), 'ownerPayout'),
      };
    }),
  };

  const byHomestay = {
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
    rows: [...groupBy(live, (r) => r.homestayId).values()]
      .map((g) => ({
        homestay: g[0].homestay,
        owner: g[0].owner,
        bookings: g.length,
        online: g.filter((r) => r.source === 'online').length,
        offline: g.filter((r) => r.source === 'offline').length,
        value: sum(g, 'payableAmount'),
        advance: sum(g, 'advanceOnline'),
      }))
      .sort((a, b) => b.bookings - a.bookings),
  };

  const byOwner = {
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
    rows: [...groupBy(live, (r) => r.ownerId).values()]
      .map((g) => ({
        owner: g[0].owner,
        phone: g[0].ownerPhone,
        plan: g[0].ownerPlan === 'pro' ? 'Pro' : 'Basic',
        bookings: g.length,
        value: sum(g, 'payableAmount'),
        pending: sum(g.filter((r) => r.payoutStatus === 'pending'), 'ownerPayout'),
        paid: sum(g.filter((r) => r.payoutStatus === 'paid'), 'ownerPayout'),
      }))
      .sort((a, b) => b.bookings - a.bookings),
  };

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
      bookings: g.length,
      share: live.length ? `${Math.round((g.length / live.length) * 100)}%` : '0%',
      value: sum(g, 'payableAmount'),
      guests: sum(g, 'guests'),
    })),
  };

  const slots = live.flatMap((r) => r.slots);
  const dayVsNight = {
    key: 'periods',
    title: 'Day vs night bookings',
    columns: [
      { header: 'Stay type', key: 'period', width: 12 },
      { header: 'Slots booked', key: 'slots', type: 'number', width: 10 },
      { header: 'Share', key: 'share', width: 7 },
    ],
    rows: ['day', 'night'].map((p) => {
      const n = slots.filter((s) => s.period === p).length;
      return {
        period: p === 'day' ? 'Day stay' : 'Night stay',
        slots: n,
        share: slots.length ? `${Math.round((n / slots.length) * 100)}%` : '0%',
      };
    }),
  };

  const bookings = {
    key: 'bookings',
    title: 'Booking report',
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
    rows: [...all].reverse(),
  };

  return {
    title: 'Platform report',
    subtitle: periodLabel(range),
    range,
    summary,
    sections: [monthly, advance, onlineVsOffline, dayVsNight, byHomestay, byOwner, customersSection(live), bookings],
  };
};

// @route GET /api/admin/reports?from=&to=&format=xlsx|pdf
// @access Private (admin)
const getAdminReport = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);
  const report = await buildAdminReport(range);
  return sendReport(res, report, req.query.format, `phumdhix-report-${range.from}-to-${range.to}`);
});

// ── Owner ──────────────────────────────────────────────────────────────────

const buildOwnerReport = async (ownerId, range) => {
  const homestayIds = (await Homestay.findAll({ where: { ownerId }, attributes: ['id'], raw: true })).map((h) => h.id);
  const all = (await loadBookings(range, { homestayId: homestayIds })).map(row);
  const live = all.filter((r) => r.live);
  const online = live.filter((r) => r.source === 'online');
  const offline = live.filter((r) => r.source === 'offline');

  const summary = [
    { label: 'Bookings', value: live.length, type: 'number' },
    { label: 'Online bookings', value: online.length, type: 'number' },
    { label: 'Offline bookings', value: offline.length, type: 'number' },
    { label: 'Cancelled', value: all.length - live.length, type: 'number' },
    { label: 'Booking value (after discounts)', value: sum(live, 'payableAmount'), type: 'money' },
    { label: 'To collect at homestay', value: sum(live, 'remainingAmount'), type: 'money' },
    { label: 'Advance received offline', value: sum(offline, 'advancePaid'), type: 'money' },
    { label: 'Payout due from PhumdhiX', value: sum(online.filter((r) => r.payoutStatus === 'pending'), 'ownerPayout'), type: 'money' },
    { label: 'Payout received from PhumdhiX', value: sum(online.filter((r) => r.payoutStatus === 'paid'), 'ownerPayout'), type: 'money' },
    { label: 'Guests hosted', value: sum(live, 'guests'), type: 'number' },
  ];

  const byMonth = groupBy(live, (r) => r.month);
  const monthly = {
    key: 'monthly',
    title: 'Monthly bookings',
    columns: [
      { header: 'Month', key: 'month', width: 9 },
      { header: 'Bookings', key: 'bookings', type: 'number', width: 8 },
      { header: 'Online', key: 'online', type: 'number', width: 7 },
      { header: 'Offline', key: 'offline', type: 'number', width: 7 },
      { header: 'Booking value', key: 'value', type: 'money', width: 12 },
      { header: 'Guests', key: 'guests', type: 'number', width: 7 },
    ],
    rows: monthsBetween(range.from, range.to).map((m) => {
      const g = byMonth.get(m) || [];
      return {
        month: m,
        bookings: g.length,
        online: g.filter((r) => r.source === 'online').length,
        offline: g.filter((r) => r.source === 'offline').length,
        value: sum(g, 'payableAmount'),
        guests: sum(g, 'guests'),
      };
    }),
  };

  const bookings = {
    key: 'bookings',
    title: 'Booking report',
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
    rows: [...all].reverse(),
  };

  const payments = {
    key: 'payments',
    title: 'Payments & payouts (online bookings)',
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
    rows: [...online].reverse().map((r) => ({
      ...r,
      couponText: r.discountAmount
        ? `${r.couponCode || ''} −${r.discountAmount} (${r.discountFundedBy === 'platform' ? 'PhumdhiX' : 'you'})`
        : '',
    })),
  };

  const offlineSection = {
    key: 'offline',
    title: 'Offline bookings',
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
    rows: [...offline].reverse(),
  };

  return {
    title: 'Owner report',
    subtitle: periodLabel(range),
    range,
    summary,
    sections: [monthly, bookings, payments, customersSection(live), offlineSection],
  };
};

// @route GET /api/owner/reports?from=&to=&format=xlsx|pdf
// @access Private (owner)
const getOwnerReport = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);
  const report = await buildOwnerReport(req.user.id, range);
  return sendReport(res, report, req.query.format, `phumdhix-owner-report-${range.from}-to-${range.to}`);
});

module.exports = { getAdminReport, getOwnerReport };
