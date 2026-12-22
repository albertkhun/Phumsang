const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { Booking, User } = require('../models');
const { include } = require('../services/bookingService');
const { round2 } = require('../utils/bookingAmounts');
const { sendReport } = require('../services/exportService');
const { recordRefund, canRecordRefund } = require('../services/paymentService');

// Payment Management: online advances collected through PayU and the manual
// payouts Phumsang makes to owners. Refunds are made manually in the PayU
// dashboard and then recorded here.

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const like = (q) => ({ [Op.like]: `%${escapeLike(q)}%` });
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded', 'cancelled', 'refund_due'];

const paymentWhere = (query) => {
  const where = { source: 'online' };
  if (PAYMENT_STATUSES.includes(query.paymentStatus)) where.paymentStatus = query.paymentStatus;
  if (['pending', 'paid'].includes(query.payoutStatus)) where.payoutStatus = query.payoutStatus;
  if (isDate(query.from) || isDate(query.to)) {
    where.createdAt = {
      ...(isDate(query.from) ? { [Op.gte]: new Date(`${query.from}T00:00:00Z`) } : {}),
      ...(isDate(query.to) ? { [Op.lte]: new Date(`${query.to}T23:59:59.999Z`) } : {}),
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

// @route GET /api/admin/payments?q=&paymentStatus=&payoutStatus=&from=&to=&format=xlsx|pdf
// @access Private (admin)
const listPayments = asyncHandler(async (req, res) => {
  const bookings = await Booking.findAll({
    where: paymentWhere(req.query),
    include: [include.homestay(['id', 'title', 'ownerId'], [{ model: User, as: 'owner', attributes: ['id', 'fullName', 'phone'] }])],
    order: [['createdAt', 'DESC']],
    limit: 1000,
  });
  const rows = bookings.map(paymentRow);

  const paid = rows.filter((r) => r.paymentStatus === 'paid');
  const live = paid.filter((r) => r.status !== 'cancelled');
  const sum = (list, key) => round2(list.reduce((s, r) => s + (Number(r[key]) || 0), 0));
  const summary = {
    collected: sum(paid, 'amount'),
    paidCount: paid.length,
    pendingCount: rows.filter((r) => r.paymentStatus === 'pending').length,
    failedCount: rows.filter((r) => ['failed', 'cancelled'].includes(r.paymentStatus)).length,
    refundedCount: rows.filter((r) => r.paymentStatus === 'refunded').length,
    // Money PayU collected that must go back to guests.
    refundDue: sum(rows.filter((r) => r.paymentStatus === 'refund_due'), 'amount'),
    refundDueCount: rows.filter((r) => r.paymentStatus === 'refund_due').length,
    platformFees: sum(live, 'platformFee'),
    payoutsPending: sum(live.filter((r) => r.payoutStatus === 'pending'), 'ownerPayout'),
    payoutsPendingCount: live.filter((r) => r.payoutStatus === 'pending').length,
    payoutsPaid: sum(live.filter((r) => r.payoutStatus === 'paid'), 'ownerPayout'),
  };

  if (['xlsx', 'pdf'].includes(req.query.format)) {
    return sendReport(
      res,
      {
        title: 'Payments',
        subtitle: `Exported ${new Date().toISOString().slice(0, 10)}`,
        summary: [
          { label: 'Advance collected', value: summary.collected, type: 'money' },
          { label: 'Platform fees (incl. GST)', value: summary.platformFees, type: 'money' },
          { label: 'Owner payouts pending', value: summary.payoutsPending, type: 'money' },
          { label: 'Owner payouts paid', value: summary.payoutsPaid, type: 'money' },
          { label: 'Refunds due', value: summary.refundDue, type: 'money' },
        ],
        sections: [{ key: 'payments', title: 'Payments', columns, rows }],
      },
      req.query.format,
      `phumsang-payments-${new Date().toISOString().slice(0, 10)}`
    );
  }

  return success(res, 200, 'Payments fetched.', { summary, items: rows });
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
