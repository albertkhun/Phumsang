const asyncHandler = require('express-async-handler');
const { Op, fn, col, literal } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { pageOf } = require('../utils/paging');
const { Booking, User } = require('../models');
const { include } = require('../services/bookingService');
const { round2 } = require('../utils/bookingAmounts');
const { sendReport } = require('../services/exportService');
const { isValidDate, todayIST } = require('../utils/dates');
const { recordRefund, canRecordRefund } = require('../services/paymentService');

// Payment Management: online advances collected through PayU and the manual
// payouts Phumsang makes to owners. Refunds are made manually in the PayU
// dashboard and then recorded here.

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const like = (q) => ({ [Op.like]: `%${escapeLike(q)}%` });

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded', 'cancelled', 'refund_due'];

const paymentWhere = (query) => {
  const where = { source: 'online' };
  if (PAYMENT_STATUSES.includes(query.paymentStatus)) where.paymentStatus = query.paymentStatus;
  if (['pending', 'paid'].includes(query.payoutStatus)) where.payoutStatus = query.payoutStatus;
  // Days in India, like every date an admin sees.
  if (isValidDate(query.from) || isValidDate(query.to)) {
    where.createdAt = {
      ...(isValidDate(query.from) ? { [Op.gte]: new Date(`${query.from}T00:00:00+05:30`) } : {}),
      ...(isValidDate(query.to) ? { [Op.lte]: new Date(`${query.to}T23:59:59.999+05:30`) } : {}),
    };
  }
  const q = String(query.q || '').trim();
  if (q) {
    where[Op.or] = [
      { bookingId: like(q) },
      { payuTxnId: like(q) },
      { payuMihpayid: like(q) },
      { guestName: like(q) },
      { contactPhone: like(q.replace(/\s+/g, '')) },
      { '$homestay.title$': like(q) },
      { '$homestay.owner.full_name$': like(q) },
    ];
  }
  return where;
};

const paymentRow = (b) => ({
  _id: b.id,
  bookingId: b.bookingId,
  createdAt: b.createdAt,
  confirmedAt: b.confirmedAt,
  status: b.status,
  customer: b.guestName,
  phone: b.contactPhone,
  homestay: b.homestay ? b.homestay.title : '',
  owner: b.homestay && b.homestay.owner ? b.homestay.owner.fullName : '',
  ownerPhone: b.homestay && b.homestay.owner ? b.homestay.owner.phone : '',
  amount: Number(b.advanceAmount),
  paymentStatus: b.paymentStatus,
  payuTxnId: b.payuTxnId,
  payuMihpayid: b.payuMihpayid,
  payuMode: b.payuMode,
  platformFee: round2(Number(b.platformFee) + Number(b.platformFeeGst)),
  discountAmount: Number(b.discountAmount),
  couponCode: b.couponCode,
  discountFundedBy: b.discountFundedBy,
  ownerPayout: Number(b.ownerPayoutAmount),
  payoutStatus: b.payoutStatus,
  payoutMethod: b.payoutMethod,
  payoutReference: b.payoutReference,
  payoutPaidAt: b.payoutPaidAt,
  payoutNote: b.payoutNote,
  refundReference: b.refundReference,
  refundedAt: b.refundedAt,
  canRecordRefund: canRecordRefund(b),
});

const columns = [
  { header: 'Booking ID', key: 'bookingId', width: 20 },
  { header: 'Date', key: 'createdAt', type: 'datetime', width: 13 },
  { header: 'Customer', key: 'customer', width: 13 },
  { header: 'Homestay', key: 'homestay', width: 14 },
  { header: 'Owner', key: 'owner', width: 12 },
  { header: 'Amount', key: 'amount', type: 'money', width: 8 },
  { header: 'Payment', key: 'paymentStatus', width: 8 },
  { header: 'PayU txn', key: 'payuTxnId', width: 16 },
  { header: 'PayU ref', key: 'payuMihpayid', width: 13 },
  { header: 'Fee + GST', key: 'platformFee', type: 'money', width: 8 },
  { header: 'Payout', key: 'ownerPayout', type: 'money', width: 8 },
  { header: 'Payout status', key: 'payoutStatus', width: 9 },
  { header: 'Paid on', key: 'payoutPaidAt', type: 'date', width: 9 },
  { header: 'Payout ref', key: 'payoutReference', width: 12 },
];

const homestayWithOwner = (attributes, ownerAttributes) =>
  include.homestay(attributes, [{ model: User, as: 'owner', attributes: ownerAttributes }]);

// Money totals over every payment matching the filters, added up by MySQL.
const paymentSummary = async (where) => {
  const groups = await Booking.findAll({
    where,
    // Needed only for searches by homestay or owner name.
    include: where[Op.or] ? [homestayWithOwner([], [])] : [],
    attributes: [
      'paymentStatus',
      'payoutStatus',
      [literal("`Booking`.`status` = 'cancelled'"), 'cancelled'],
      [fn('COUNT', col('Booking.id')), 'n'],
      [fn('SUM', col('Booking.advance_amount')), 'amount'],
      [literal('SUM(`Booking`.`platform_fee` + `Booking`.`platform_fee_gst`)'), 'fees'],
      [fn('SUM', col('Booking.owner_payout_amount')), 'payout'],
    ],
    group: ['Booking.payment_status', 'Booking.payout_status', literal('cancelled')],
    raw: true,
  });
  const total = (list, key) => round2(list.reduce((s, g) => s + (Number(g[key]) || 0), 0));
  const byStatus = (...statuses) => groups.filter((g) => statuses.includes(g.paymentStatus));
  const paid = byStatus('paid');
  const live = paid.filter((g) => !Number(g.cancelled));
  const payouts = (status) => live.filter((g) => g.payoutStatus === status);
  return {
    collected: total(paid, 'amount'),
    paidCount: total(paid, 'n'),
    pendingCount: total(byStatus('pending'), 'n'),
    failedCount: total(byStatus('failed', 'cancelled'), 'n'),
    refundedCount: total(byStatus('refunded'), 'n'),
    // Money PayU collected that must go back to guests.
    refundDue: total(byStatus('refund_due'), 'amount'),
    refundDueCount: total(byStatus('refund_due'), 'n'),
    platformFees: total(live, 'fees'),
    payoutsPending: total(payouts('pending'), 'payout'),
    payoutsPendingCount: total(payouts('pending'), 'n'),
    payoutsPaid: total(payouts('paid'), 'payout'),
  };
};

// Newest first, `limit` at a time.
const loadPayments = async (where, page) =>
  (
    await Booking.findAll({
      where,
      include: [homestayWithOwner(['id', 'title', 'ownerId'], ['id', 'fullName', 'phone'])],
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      ...page,
    })
  ).map(paymentRow);

// Every matching payment for an export, in batches.
async function* paymentBatches(where, size = 1000) {
  let last = null;
  for (;;) {
    const after = last && {
      [Op.or]: [{ createdAt: { [Op.lt]: last.createdAt } }, { createdAt: last.createdAt, id: { [Op.lt]: last._id } }],
    };
    // eslint-disable-next-line no-await-in-loop
    const rows = await loadPayments(after ? { [Op.and]: [where, after] } : where, { limit: size });
    if (rows.length) yield rows;
    if (rows.length < size) return;
    last = rows[rows.length - 1];
  }
}

// @route GET /api/admin/payments?q=&paymentStatus=&payoutStatus=&from=&to=&limit=&offset=&format=xlsx|pdf
// @access Private (admin)
// The summary covers every matching payment and comes with the first page.
const listPayments = asyncHandler(async (req, res) => {
  const where = paymentWhere(req.query);

  if (['xlsx', 'pdf'].includes(req.query.format)) {
    const summary = await paymentSummary(where);
    return sendReport(
      res,
      {
        title: 'Payments',
        subtitle: `Exported ${todayIST()}`,
        summary: [
          { label: 'Advance collected', value: summary.collected, type: 'money' },
          { label: 'Platform fees (incl. GST)', value: summary.platformFees, type: 'money' },
          { label: 'Owner payouts pending', value: summary.payoutsPending, type: 'money' },
          { label: 'Owner payouts paid', value: summary.payoutsPaid, type: 'money' },
          { label: 'Refunds due', value: summary.refundDue, type: 'money' },
        ],
        sections: [{ key: 'payments', title: 'Payments', columns, batches: () => paymentBatches(where) }],
      },
      req.query.format,
      `phumsang-payments-${todayIST()}`
    );
  }

  const page = pageOf(req.query, 200);
  const [summary, items] = await Promise.all([page.offset ? null : paymentSummary(where), loadPayments(where, page)]);
  return success(res, 200, 'Payments fetched.', { summary, items });
});

// @route PATCH /api/admin/payments/:bookingId/payout
// body: { status: 'paid' | 'pending', method, reference, paidAt, note }
// @access Private (admin) — record the manual transfer to the owner
const updatePayout = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ where: { bookingId: req.params.bookingId } });
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (booking.source !== 'online' || booking.paymentStatus !== 'paid' || booking.payoutStatus === 'not_applicable') {
    return failure(res, 409, 'Only paid online bookings have an owner payout.');
  }

  const { status, method, reference, paidAt, note } = req.body;
  if (status === 'pending') {
    await booking.update({ payoutStatus: 'pending', payoutMethod: null, payoutReference: null, payoutPaidAt: null, payoutNote: null });
  } else if (status === 'paid') {
    if (!['upi', 'cash', 'bank_transfer', 'other'].includes(method)) {
      return failure(res, 422, 'Choose how the payout was made (UPI, cash, bank transfer or other).');
    }
    const when = paidAt ? new Date(paidAt) : new Date();
    if (Number.isNaN(when.getTime())) return failure(res, 422, 'Invalid payout date.');
    await booking.update({
      payoutStatus: 'paid',
      payoutMethod: method,
      payoutReference: String(reference || '').trim().slice(0, 120) || null,
      payoutPaidAt: when,
      payoutNote: String(note || '').trim().slice(0, 255) || null,
    });
  } else {
    return failure(res, 422, "status must be 'paid' or 'pending'.");
  }
  return success(res, 200, status === 'paid' ? 'Payout marked as paid.' : 'Payout marked as pending.', booking);
});

// @route PATCH /api/admin/payments/:bookingId/refund
// body: { reference, refundedAt }
// @access Private (admin) — record a refund made in the PayU dashboard
const markRefunded = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ where: { bookingId: req.params.bookingId } });
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (!canRecordRefund(booking)) {
    return failure(res, 409, 'Only refund-due payments, or paid bookings that were cancelled, can be marked refunded.');
  }
  await recordRefund(booking, { reference: req.body.reference, refundedAt: req.body.refundedAt });
  return success(res, 200, 'Refund recorded.', booking);
});

module.exports = { listPayments, updatePayout, markRefunded };
