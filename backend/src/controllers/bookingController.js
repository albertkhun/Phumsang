const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const qs = require('querystring');
const { success, failure } = require('../utils/apiResponse');
const Booking = require('../models/Booking');
const Homestay = require('../models/Homestay');
const payuConfig = require('../config/payu');
const env = require('../config/env');
const generateBookingId = require('../utils/generateBookingId');
const slotService = require('../services/slotService');
const notificationService = require('../services/notificationService');

const ADVANCE_PER_SLOT = Booking.ADVANCE_PER_SLOT;

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Generate a unique PayU txnid that is also stored on the booking.
 * Format: PHX-<bookingId>-<timestamp>
 * Max 25 chars enforced by PayU; bookingId is ~18 chars, we truncate safely.
 */
const generatePayUTxnId = () => {
  const rand = crypto.randomBytes(4).toString('hex');
  const ts = Date.now().toString();
  return `PHX-${rand}-${ts}`.slice(0, 25);
};

/**
 * Generate SHA-512 PayU request hash.
 * Official formula: sha512(key|txnid|amount|productinfo|firstname|email|udf1|udf2|udf3|udf4|udf5||||||SALT)
 */
const generatePayUHash = ({
  key,
  txnid,
  amount,
  productinfo,
  firstname,
  email,
  udf1 = '',
  udf2 = '',
  udf3 = '',
  udf4 = '',
  udf5 = '',
  salt,
}) => {
  const hashString = [
    key,
    txnid,
    amount,
    productinfo,
    firstname,
    email,
    udf1,
    udf2,
    udf3,
    udf4,
    udf5,
    '',
    '',
    '',
    '',
    '',
    salt,
  ].join('|');

  return crypto.createHash('sha512').update(hashString).digest('hex');
};

/**
 * Verify PayU reverse hash from callback response.
 * Official formula: sha512(SALT|status||||||udf5|udf4|udf3|udf2|udf1|email|firstname|productinfo|amount|txnid|key)
 * Note the reversed field order and SALT at front, status right after SALT.
 */
const verifyPayUReverseHash = ({
  salt,
  status,
  udf5 = '',
  udf4 = '',
  udf3 = '',
  udf2 = '',
  udf1 = '',
  email,
  firstname,
  productinfo,
  amount,
  txnid,
  key,
  receivedHash,
}) => {
  const hashString = [
    salt,
    status,
    '',
    '',
    '',
    '',
    '',
    udf5,
    udf4,
    udf3,
    udf2,
    udf1,
    email,
    firstname,
    productinfo,
    amount,
    txnid,
    key,
  ].join('|');

  const computed = crypto.createHash('sha512').update(hashString).digest('hex');

  return computed === receivedHash;
};

// ─── Controllers ────────────────────────────────────────────────────────────

/**
 * POST /api/bookings/initiate
 * body: { homestayId, slots: [{date, period}], guestCount, contactPhone }
 * Access: Private (guest)
 *
 * Step 1: Validate availability, create a pending_payment Booking record,
 * compute a server-side PayU hash, and return the form parameters the
 * frontend will POST to PayU's hosted checkout endpoint.
 *
 * Slots are NOT locked yet — they lock only on confirmed payment, to avoid
 * holding inventory hostage on abandoned checkouts.
 */
const initiateBooking = asyncHandler(async (req, res) => {
  const { homestayId, slots, guestCount, contactPhone } = req.body;

  if (!homestayId || !Array.isArray(slots) || slots.length === 0) {
    return failure(res, 400, 'homestayId and at least one slot are required.');
  }
  if (!guestCount || guestCount < 1) {
    return failure(res, 400, 'guestCount must be at least 1.');
  }
  if (!contactPhone) {
    return failure(res, 400, 'contactPhone is required.');
  }

  const homestay = await Homestay.findById(homestayId);
  if (!homestay || homestay.status !== 'active') {
    return failure(res, 404, 'Homestay not found.');
  }

  // Will throw 409 if any requested slot is already taken.
  await slotService.assertSlotsAvailable(homestayId, slots);

  // Server is authoritative for the advance amount — never trust client-sent amounts.
  const advanceAmount = slots.length * ADVANCE_PER_SLOT;
  const bookingId = generateBookingId();
  const payuTxnId = generatePayUTxnId();

  // Validate PayU credentials before creating the booking record.
  payuConfig.assertPayUConfigured();

  const booking = await Booking.create({
    bookingId,
    guest: req.user._id,
    homestay: homestayId,
    slots,
    guestCount,
    advanceAmount,
    contactPhone,
    status: 'pending_payment',
    payment: {
      payuTxnId,
      status: 'pending',
    },
  });

  // Build surl/furl — these must be publicly reachable backend endpoints.
  const surl = `${env.backendUrl}/api/payment/payu/callback/success`;
  const furl = `${env.backendUrl}/api/payment/payu/callback/failure`;

  // Guest user details for PayU form fields.
  const firstname = req.user.name ? req.user.name.split(' ')[0] : 'Guest';
  const email = req.user.email || `${req.user.phone || 'guest'}@phumdhix.in`;
  const phone = contactPhone;

  const payuParams = {
    key: env.payu.key,
    txnid: payuTxnId,
    amount: advanceAmount.toFixed(2),         // e.g. "500.00"
    productinfo: `Advance booking - ${homestay.title}`,
    firstname,
    email,
    phone,
    surl,
    furl,
    udf1: bookingId,   // Store our bookingId in udf1 for easy retrieval in callback
    udf2: '',
    udf3: '',
    udf4: '',
    udf5: '',
  };

  // Generate the request hash SERVER-SIDE. Salt NEVER leaves the server.
  payuParams.hash = generatePayUHash({
    ...payuParams,
    salt: env.payu.salt,
  });

  return success(res, 201, 'Booking initiated. Proceed to PayU payment.', {
    booking: {
      bookingId: booking.bookingId,
      advanceAmount: booking.advanceAmount,
      status: booking.status,
    },
    payuParams,
    payuEndpoint: payuConfig.getPayUEndpoint(),
  });
});

/**
 * POST /api/payment/payu/callback/success
 * Called by PayU via POST redirect after a successful payment.
 * Access: Public (PayU callback) — no auth middleware.
 *
 * Flow:
 *   1. Verify reverse hash (cryptographic integrity check)
 *   2. Check status === 'success'
 *   3. Match txnid/bookingId to DB record
 *   4. Validate amount matches expected advance
 *   5. Idempotency — do not re-process if already confirmed
 *   6. Re-check slot availability before locking
 *   7. Lock slots
 *   8. Confirm booking
 *   9. Redirect browser to frontend success page
 */
const handlePayUSuccess = asyncHandler(async (req, res) => {
  const body = req.body;

  const {
    status,
    txnid,
    mihpayid,
    amount,
    productinfo,
    firstname,
    email,
    udf1: bookingId,
    udf2 = '',
    udf3 = '',
    udf4 = '',
    udf5 = '',
    hash: receivedHash,
    mode,
  } = body;

  // ── 1. Cryptographic verification (reverse hash) ──────────────────────────
  const hashValid = verifyPayUReverseHash({
    salt: env.payu.salt,
    status,
    udf5, udf4, udf3, udf2, udf1: bookingId || '',
    email: email || '',
    firstname: firstname || '',
    productinfo: productinfo || '',
    amount: amount || '',
    txnid: txnid || '',
    key: env.payu.key,
    receivedHash: (receivedHash || '').toLowerCase(),
  });

  if (!hashValid) {
    console.error('[PayU] Hash verification FAILED for txnid:', txnid);
    return res.redirect(`${env.frontendUrl}/booking/failure?reason=hash_mismatch`);
  }

  // ── 2. Status check ────────────────────────────────────────────────────────
  if (status !== 'success') {
    console.warn('[PayU] Callback at success URL but status is:', status, 'txnid:', txnid);
    const failureBookingId = bookingId || '';
    // Update payment status to failed if we can find the booking
    if (failureBookingId) {
      await Booking.findOneAndUpdate(
        { bookingId: failureBookingId, status: 'pending_payment' },
        { 'payment.status': 'failed' }
      );
    }
    return res.redirect(
      `${env.frontendUrl}/booking/failure/${encodeURIComponent(failureBookingId)}?reason=${encodeURIComponent(status)}`
    );
  }

  // ── 3. Find booking by bookingId stored in udf1 ───────────────────────────
  if (!bookingId) {
    console.error('[PayU] No bookingId in callback (udf1 is empty), txnid:', txnid);
    return res.redirect(`${env.frontendUrl}/booking/failure?reason=missing_booking`);
  }

  const booking = await Booking.findOne({ bookingId }).populate('homestay');
  if (!booking) {
    console.error('[PayU] Booking not found for bookingId:', bookingId);
    return res.redirect(`${env.frontendUrl}/booking/failure?reason=booking_not_found`);
  }

  // ── 4. Validate txnid matches what we stored ──────────────────────────────
  if (booking.payment.payuTxnId !== txnid) {
    console.error('[PayU] txnid mismatch! Expected:', booking.payment.payuTxnId, 'Got:', txnid);
    return res.redirect(
      `${env.frontendUrl}/booking/failure/${encodeURIComponent(bookingId)}?reason=txnid_mismatch`
    );
  }

  // ── 5. Idempotency — already processed? ──────────────────────────────────
  if (booking.status === 'confirmed' || booking.payment.status === 'paid') {
    console.log('[PayU] Duplicate callback for already-confirmed booking:', bookingId);
    return res.redirect(`${env.frontendUrl}/booking/success/${encodeURIComponent(bookingId)}`);
  }

  if (booking.status !== 'pending_payment') {
    console.warn('[PayU] Unexpected booking status:', booking.status, 'for bookingId:', bookingId);
    return res.redirect(
      `${env.frontendUrl}/booking/failure/${encodeURIComponent(bookingId)}?reason=invalid_status`
    );
  }

  // ── 6. Validate amount (server-side) ──────────────────────────────────────
  const expectedAmount = booking.advanceAmount.toFixed(2);
  const receivedAmount = parseFloat(amount || '0').toFixed(2);
  if (expectedAmount !== receivedAmount) {
    console.error('[PayU] Amount mismatch! Expected:', expectedAmount, 'Got:', receivedAmount);
    booking.payment.status = 'failed';
    await booking.save();
    return res.redirect(
      `${env.frontendUrl}/booking/failure/${encodeURIComponent(bookingId)}?reason=amount_mismatch`
    );
  }

  // ── 7. Re-check slot availability before locking ─────────────────────────
  try {
    await slotService.assertSlotsAvailable(booking.homestay._id, booking.slots);
  } catch (err) {
    booking.payment.status = 'refunded';
    booking.status = 'cancelled';
    await booking.save();
    console.error('[PayU] Slots became unavailable during payment for:', bookingId, err.message);
    return res.redirect(
      `${env.frontendUrl}/booking/failure/${encodeURIComponent(bookingId)}?reason=slots_taken`
    );
  }

  // ── 8. Lock slots and confirm booking ─────────────────────────────────────
  await slotService.lockSlots(booking.homestay._id, booking.slots, booking._id, false);

  booking.payment.payuMihpayid = mihpayid;
  booking.payment.payuMode = mode;
  booking.payment.status = 'paid';
  booking.status = 'confirmed';
  await booking.save();

  console.log('[PayU] Booking confirmed successfully:', bookingId, 'mihpayid:', mihpayid);

  // Notify admins in real time. Never blocks or fails the payment flow;
  // duplicates are prevented by the notification's unique dedupeKey.
  // Promise.resolve().then(...) also catches synchronous errors (e.g. a missing export).
  Promise.resolve()
    .then(() => notificationService.notifyBookingConfirmed(booking))
    .catch((err) => console.error('[Notify] booking.confirmed failed:', err));

  // ── 9. Redirect browser to frontend success page ──────────────────────────
  return res.redirect(`${env.frontendUrl}/booking/success/${encodeURIComponent(bookingId)}`);
});

/**
 * POST /api/payment/payu/callback/failure
 * Called by PayU via POST redirect after a failed or cancelled payment.
 * Access: Public (PayU callback) — no auth middleware.
 */
const handlePayUFailure = asyncHandler(async (req, res) => {
  const body = req.body;
  const {
    status,
    txnid,
    udf1: bookingId,
    hash: receivedHash,
    amount,
    productinfo,
    firstname,
    email,
    udf2 = '',
    udf3 = '',
    udf4 = '',
    udf5 = '',
  } = body;

  console.log('[PayU] Failure callback received. status:', status, 'txnid:', txnid, 'bookingId:', bookingId);

  // Verify hash integrity even for failures.
  if (receivedHash && env.payu.salt) {
    const hashValid = verifyPayUReverseHash({
      salt: env.payu.salt,
      status: status || '',
      udf5, udf4, udf3, udf2, udf1: bookingId || '',
      email: email || '',
      firstname: firstname || '',
      productinfo: productinfo || '',
      amount: amount || '',
      txnid: txnid || '',
      key: env.payu.key,
      receivedHash: (receivedHash || '').toLowerCase(),
    });
    if (!hashValid) {
      console.warn('[PayU] Hash verification failed on failure callback for txnid:', txnid);
    }
  }

  // Mark payment as failed/cancelled in the DB (best-effort, non-blocking on redirect).
  if (bookingId) {
    try {
      await Booking.findOneAndUpdate(
        { bookingId, status: 'pending_payment' },
        {
          'payment.status': status === 'userCancelled' ? 'cancelled' : 'failed',
        }
      );
    } catch (err) {
      console.error('[PayU] Failed to update booking status on failure callback:', err);
    }
  }

  const failurePath = bookingId
    ? `/booking/failure/${encodeURIComponent(bookingId)}`
    : '/booking/failure';

  return res.redirect(
    `${env.frontendUrl}${failurePath}?reason=${encodeURIComponent(status || 'failed')}`
  );
});

/**
 * GET /api/bookings/:bookingId
 * Fetch a single booking by bookingId (for the success/details page).
 * Access: Private (guest)
 *
 * This is the route that was MISSING — causing the "Route not found" error.
 * The frontend BookingSuccess page fetches this to display booking details.
 */
const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingId: req.params.bookingId })
    .populate('homestay', 'title address images coverImage nightPrice dayPrice kitchenCharge boatPickupCharge');

  if (!booking) return failure(res, 404, 'Booking not found.');

  // Security: guest can only see their own booking.
  if (String(booking.guest) !== String(req.user._id)) {
    return failure(res, 403, 'This booking does not belong to you.');
  }

  return success(res, 200, 'Booking fetched.', booking);
});

// ─── Existing booking management controllers ─────────────────────────────────

// GET /api/bookings/my/upcoming
const getMyUpcomingBookings = asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const bookings = await Booking.find({
    guest: req.user._id,
    status: 'confirmed',
    'slots.date': { $gte: today },
  })
    .populate('homestay', 'title address images')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Upcoming bookings fetched.', bookings);
});

// GET /api/bookings/my/history
const getMyBookingHistory = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({
    guest: req.user._id,
    status: { $in: ['completed', 'cancelled'] },
  })
    .populate('homestay', 'title address images')
    .sort({ createdAt: -1 });

  return success(res, 200, 'Booking history fetched.', bookings);
});

// PATCH /api/bookings/:bookingId/cancel
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingId: req.params.bookingId });
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (String(booking.guest) !== String(req.user._id)) {
    return failure(res, 403, 'This booking does not belong to you.');
  }
  if (booking.status !== 'confirmed') {
    return failure(res, 409, `Cannot cancel a booking with status ${booking.status}.`);
  }

  await slotService.releaseSlots(booking.homestay, booking.slots);
  booking.status = 'cancelled';
  await booking.save();

  return success(res, 200, 'Booking cancelled.', booking);
});

module.exports = {
  initiateBooking,
  handlePayUSuccess,
  handlePayUFailure,
  getBookingById,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
};