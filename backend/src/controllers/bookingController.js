const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const { success, failure } = require('../utils/apiResponse');
const { Booking, Homestay, BookingPlatformDiscount } = require('../models');
const payuConfig = require('../config/payu');
const env = require('../config/env');
const slotService = require('../services/slotService');
const notificationService = require('../services/notificationService');
const { applyPayUResult } = require('../services/paymentService');
const { normalizeSlots, include, idsWithSlotDate, createBooking, tokenMatches } = require('../services/bookingService');
const { normalizePhone } = require('../utils/phone');
const { quoteOnlineBooking, assertBookableDates } = require('../services/quoteService');
const subscriptionService = require('../services/subscriptionService');
const settingsService = require('../services/settingsService');
const { resolveStayTimes, isBookingClosed, bookingClosesAt } = require('../utils/stayTimes');
const { todayIST } = require('../utils/dates');

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Generate a unique PayU txnid that is also stored on the booking.
 * Format: PHX-<random>-<timestamp>
 * Max 25 chars enforced by PayU.
 */
const generatePayUTxnId = () => {
  const rand = crypto.randomBytes(4).toString('hex');
  const ts = Date.now().toString();
  return `PHX-${rand}-${ts}`.slice(0, 25);
};

// PayU's firstname field: letters only, first word of the name.
const payuFirstName = (name) => (String(name || '').trim().split(/\s+/)[0] || '').replace(/[^A-Za-z]/g, '') || 'Guest';

// Where the browser lands after a verified payment. The access token lets
// guests who booked without an account open their confirmation.
const successUrl = (booking) =>
  `${env.frontendUrl}/booking/success/${encodeURIComponent(booking.bookingId)}?access=${booking.accessToken}`;

const failureUrl = (bookingId, reason) =>
  `${env.frontendUrl}/booking/failure${bookingId ? `/${encodeURIComponent(bookingId)}` : ''}?reason=${encodeURIComponent(reason || 'failed')}`;

// The fields applyPayUResult needs from a (hash-verified) PayU POST body.
const payuResultFromBody = (body) => ({
  bookingId: body.udf1 || null,
  txnid: body.txnid,
  status: body.status,
  amount: body.amount,
  mihpayid: body.mihpayid,
  mode: body.mode,
  unmappedStatus: body.unmappedstatus,
});

// Browser redirect for an applyPayUResult outcome.
const redirectFor = (res, { outcome, booking, reason }, bookingId) => {
  if (outcome === 'confirmed' || outcome === 'already') return res.redirect(successUrl(booking));
  return res.redirect(failureUrl(booking ? booking.bookingId : bookingId, reason));
};

// For the browser's return from PayU: the guest may have paid, so a passing
// database problem must show "payment processing", never a raw error. The
// booking stays pending and the webhook or reconciliation job settles it.
const applyForBrowser = async (body) => {
  try {
    return await applyPayUResult(payuResultFromBody(body));
  } catch (err) {
    console.error('[PayU] Could not apply result for', body.udf1, err);
    return { outcome: 'pending', reason: body.status === 'success' ? 'pending' : 'failed' };
  }
};

// ─── Controllers ────────────────────────────────────────────────────────────

// Who is booking: the logged-in user's profile, or the details typed at checkout.
// Returns { guestName, contactPhone } or sends a 400 and returns null.
const resolveBooker = (req, res) => {
  if (req.user) {
    if (!req.user.phone) {
      failure(res, 400, 'Please add your phone number to your profile before booking.');
      return null;
    }
    return { guestName: req.user.fullName || 'Guest', contactPhone: req.user.phone };
  }
  const guestName = String(req.body.guestName || '').trim();
  const contactPhone = normalizePhone(req.body.contactPhone);
  if (!guestName) {
    failure(res, 400, 'Please enter your name.');
    return null;
  }
  if (!contactPhone) {
    failure(res, 400, 'Enter a valid 10-digit mobile number.');
    return null;
  }
  return { guestName, contactPhone };
};

// Shared validation for checkout and coupon preview.
// Returns { homestay, slots, guestCount } or sends an error and returns null.
const loadBookingRequest = async (req, res) => {
  const { homestayId } = req.body;
  const guestCount = Number(req.body.guestCount);
  const slots = normalizeSlots(req.body.slots);

  if (!homestayId || !slots) {
    failure(res, 400, 'homestayId and at least one valid slot ({ date: YYYY-MM-DD, period: day|night }) are required.');
    return null;
  }
  if (!Number.isInteger(guestCount) || guestCount < 1) {
    failure(res, 400, 'guestCount must be at least 1.');
    return null;
  }
  const homestay = await Homestay.findByPk(homestayId);
  if (!homestay || homestay.status !== 'active' || homestay.pausedForPlan) {
    failure(res, 404, 'Homestay not found.');
    return null;
  }
  if (homestay.maxGuests && guestCount > homestay.maxGuests) {
    failure(res, 400, `This homestay allows at most ${homestay.maxGuests} guests.`);
    return null;
  }
  await assertBookableDates(slots);
  const stayTimes = resolveStayTimes(homestay, await settingsService.getAll());
  const closed = slots.find((s) => isBookingClosed(s, stayTimes));
  if (closed) {
    failure(res, 409, `Online booking for this ${closed.period} stay closed at ${bookingClosesAt(closed, stayTimes)}. Please choose another date.`);
    return null;
  }
  return { homestay, slots, guestCount };
};

/**
 * POST /api/coupons/validate
 * body: { couponCode, homestayId, slots, guestCount, contactPhone? }
 * Access: Public (optional auth). Previews a coupon without booking.
 */
const previewCoupon = asyncHandler(async (req, res) => {
  const loaded = await loadBookingRequest(req, res);
  if (!loaded) return undefined;
  if (!String(req.body.couponCode || '').trim()) return failure(res, 400, 'Enter a coupon code.');

  const quote = await quoteOnlineBooking({
    ...loaded,
    couponCode: req.body.couponCode,
    userId: req.user ? req.user.id : null,
    contactPhone: req.user ? req.user.phone : normalizePhone(req.body.contactPhone),
  });

  return success(res, 200, 'Coupon applied.', {
    couponCode: quote.couponCode,
    description: quote.coupon.description,
    totalAmount: quote.totalAmount,
    discountAmount: quote.discountAmount,
    advanceAmount: quote.advanceAmount,
    remainingAmount: quote.remainingAmount,
  });
});

/**
 * POST /api/bookings/initiate
 * Logged in:  body { homestayId, slots: [{date, period}], guestCount, couponCode? }
 *             (name and phone come from the user's profile)
 * Guest:      body { homestayId, slots, guestCount, guestName, contactPhone, couponCode? }
 * Access: Public (optional auth)
 *
 * Validates availability, creates a pending_payment booking, computes a
 * server-side PayU hash, and returns the form parameters the frontend POSTs
 * to PayU's hosted checkout.
 *
 * Slots are NOT locked yet — they lock only on confirmed payment, to avoid
 * holding inventory hostage on abandoned checkouts.
 */
const initiateBooking = asyncHandler(async (req, res) => {
  const booker = resolveBooker(req, res);
  if (!booker) return undefined;
  const { guestName, contactPhone } = booker;

  const loaded = await loadBookingRequest(req, res);
  if (!loaded) return undefined;
  const { homestay, slots, guestCount } = loaded;

  // Will throw 409 if any requested slot is already taken.
  await slotService.assertSlotsAvailable(homestay.id, slots);

  // Validate PayU credentials before creating the booking record.
  payuConfig.assertPayUConfigured();

  // Server is authoritative for all amounts — never trust client-sent amounts.
  const quote = await quoteOnlineBooking({
    homestay,
    slots,
    guestCount,
    couponCode: req.body.couponCode || null,
    userId: req.user ? req.user.id : null,
    contactPhone,
  });
  const { advanceAmount, totalAmount } = quote;
  const payuTxnId = generatePayUTxnId();

  const booking = await createBooking(
    {
      guestId: req.user ? req.user.id : null,
      guestName,
      contactPhone,
      homestayId: homestay.id,
      guestCount,
      source: 'online',
      totalAmount,
      advanceAmount,
      couponId: quote.coupon ? quote.coupon.id : null,
      couponCode: quote.couponCode,
      discountAmount: quote.discountAmount,
      discountFundedBy: quote.discountFundedBy,
      platformFee: quote.platformFee,
      platformFeeGst: quote.platformFeeGst,
      ownerPayoutAmount: quote.ownerPayoutAmount,
      kitchenCharge: quote.kitchenCharge,
      kitchenChargeOriginal: quote.kitchenChargeOriginal,
      payoutStatus: 'not_applicable', // becomes 'pending' once paid
      stayTimes: resolveStayTimes(homestay, await settingsService.getAll()),
      payuTxnId,
      paymentStatus: 'pending',
      status: 'pending_payment',
    },
    slots
  );

  // Admin discounts that priced this booking: counted (once confirmed)
  // towards their "first N bookings per homestay" limit.
  if (quote.platformDiscountIds.length) {
    await BookingPlatformDiscount.bulkCreate(
      quote.platformDiscountIds.map((platformDiscountId) => ({
        bookingId: booking.id,
        platformDiscountId,
        homestayId: homestay.id,
      }))
    );
  }

  // surl/furl must be publicly reachable backend endpoints.
  const surl = `${env.backendUrl}/api/payment/payu/callback/success`;
  const furl = `${env.backendUrl}/api/payment/payu/callback/failure`;

  const payuParams = {
    key: env.payu.key,
    txnid: payuTxnId,
    amount: advanceAmount.toFixed(2), // e.g. "500.00"
    productinfo: `Advance booking - ${homestay.title}`,
    firstname: payuFirstName(guestName),
    email: (req.user && req.user.email) || `${contactPhone.replace(/\D/g, '')}@phumsang.in`,
    phone: contactPhone,
    surl,
    furl,
    udf1: booking.bookingId, // our bookingId, read back in the callback
    udf2: '',
    udf3: '',
    udf4: '',
    udf5: '',
  };

  // Generate the request hash SERVER-SIDE. Salt NEVER leaves the server.
  payuParams.hash = payuConfig.requestHash(payuParams);

  return success(res, 201, 'Booking initiated. Proceed to PayU payment.', {
    booking: {
      bookingId: booking.bookingId,
      advanceAmount: booking.advanceAmount,
      totalAmount: booking.totalAmount,
      discountAmount: quote.discountAmount,
      couponCode: quote.couponCode,
      remainingAmount: quote.remainingAmount,
      kitchen: booking.toJSON().kitchen,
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
 * 1. Verify the reverse hash — nothing in the body is trusted before this.
 * 2. applyPayUResult: match txnid, check amount, re-check + lock slots and
 *    confirm in one transaction (idempotent), or flag a refund.
 * 3. Redirect the browser to the frontend success / failure page.
 */
const handlePayUSuccess = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!payuConfig.isValidResponseHash(body)) {
    console.error('[PayU] Hash verification FAILED on success callback, txnid:', body.txnid);
    return res.redirect(failureUrl(null, 'hash_mismatch'));
  }
  const result = await applyForBrowser(body);
  return redirectFor(res, result, body.udf1);
});

/**
 * POST /api/payment/payu/callback/failure
 * Called by PayU via POST redirect after a failed, cancelled or pending payment.
 * Access: Public (PayU callback) — no auth middleware.
 * Only a hash-verified body may change a booking; anything else just redirects.
 */
const handlePayUFailure = asyncHandler(async (req, res) => {
  const body = req.body || {};
  console.log('[PayU] Failure callback. status:', body.status, 'txnid:', body.txnid, 'bookingId:', body.udf1);

  if (!payuConfig.isValidResponseHash(body)) {
    console.warn('[PayU] Hash verification failed on failure callback, txnid:', body.txnid, '— booking left unchanged.');
    return res.redirect(failureUrl(body.udf1, 'failed'));
  }
  const result = await applyForBrowser(body);
  return redirectFor(res, result, body.udf1);
});

/**
 * POST /api/payment/payu/webhook
 * Server-to-server notification from PayU (configure it in the PayU
 * dashboard for payment success and failure). Confirms bookings even when the
 * guest's browser never came back from PayU.
 * Access: Public (PayU) — authenticated by the reverse hash.
 */
const handlePayUWebhook = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!payuConfig.isValidResponseHash(body)) {
    console.warn('[PayU] Webhook hash verification failed, txnid:', body.txnid);
    return res.status(401).json({ ok: false });
  }
  if (subscriptionService.isSubscriptionPayment(body)) {
    const r = await subscriptionService.applyPayUResult(subscriptionResultFromBody(body));
    return res.status(200).json({ ok: true, outcome: r.outcome, reason: r.reason });
  }
  const { outcome, reason } = await applyPayUResult(payuResultFromBody(body));
  return res.status(200).json({ ok: true, outcome, reason });
});

// ─── Owner Pro plan payments ────────────────────────────────────────────────

const subscriptionResultFromBody = (body) => ({
  subscriptionId: body.udf1 || null,
  txnid: body.txnid,
  status: body.status,
  amount: body.amount,
  mihpayid: body.mihpayid,
  mode: body.mode,
});

const planResultUrl = (result) => `${env.ownerPortalUrl}/plan?result=${encodeURIComponent(result)}`;

/**
 * POST /api/payment/payu/subscription/success | /failure
 * PayU's browser redirect after an owner pays (or doesn't) for Pro.
 * Only a hash-verified body may change a subscription; then the owner lands
 * back on the Plan & billing page.
 */
const handleSubscriptionCallback = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!payuConfig.isValidResponseHash(body)) {
    console.warn('[PayU] Hash verification failed on subscription callback, txnid:', body.txnid);
    return res.redirect(planResultUrl('failed'));
  }
  const { outcome } = await subscriptionService.applyPayUResult(subscriptionResultFromBody(body));
  return res.redirect(planResultUrl(outcome === 'activated' || outcome === 'already' ? 'success' : 'failed'));
});

/**
 * GET /api/bookings/:bookingId?access=<token>
 * Fetch a single booking (success page / booking details page).
 * Access: the logged-in guest who made it, or anyone holding its access
 * token (how guests without an account see their confirmation).
 */
const getBookingById = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({
    where: { bookingId: req.params.bookingId },
    include: [
      include.slots,
      include.homestay([
        'id', 'title', 'address', 'images', 'coverImage',
        'nightPrice', 'dayPrice', 'kitchenCharge', 'boatPickupCharge',
      ]),
    ],
  });

  if (!booking) return failure(res, 404, 'Booking not found.');

  const ownsIt = !!(req.user && booking.guestId && booking.guestId === req.user.id);
  if (!ownsIt && !tokenMatches(req.query.access, booking.accessToken)) {
    return failure(res, 403, 'You do not have access to this booking.');
  }

  return success(res, 200, 'Booking fetched.', booking);
});

// ─── Logged-in guest booking management ──────────────────────────────────────

const listHomestayAttrs = ['id', 'title', 'address', 'images'];

// GET /api/bookings/my/upcoming
const getMyUpcomingBookings = asyncHandler(async (req, res) => {
  const today = todayIST();
  const bookings = await Booking.findAll({
    where: { guestId: req.user.id, status: 'confirmed', id: idsWithSlotDate('>=', today) },
    include: [include.slots, include.homestay(listHomestayAttrs)],
    order: [['createdAt', 'DESC']],
  });

  return success(res, 200, 'Upcoming bookings fetched.', bookings);
});

// GET /api/bookings/my/history
const getMyBookingHistory = asyncHandler(async (req, res) => {
  const bookings = await Booking.findAll({
    where: { guestId: req.user.id, status: ['completed', 'cancelled'] },
    include: [include.slots, include.homestay(listHomestayAttrs)],
    order: [['createdAt', 'DESC']],
  });

  return success(res, 200, 'Booking history fetched.', bookings);
});

// PATCH /api/bookings/:bookingId/cancel
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({
    where: { bookingId: req.params.bookingId },
    include: [include.slots],
  });
  if (!booking) return failure(res, 404, 'Booking not found.');
  if (booking.guestId !== req.user.id) {
    return failure(res, 403, 'This booking does not belong to you.');
  }

  // Checked under the homestay's lock: the owner may be checking the guest in
  // at this very moment.
  await slotService.withHomestayLock(booking.homestayId, async (t) => {
    const fresh = await Booking.findByPk(booking.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (fresh.status !== 'confirmed') {
      throw Object.assign(new Error(`Cannot cancel a booking with status ${fresh.status}.`), { statusCode: 409 });
    }
    if (!booking.slots.some((s) => s.date >= todayIST())) {
      throw Object.assign(new Error('This stay is already over and can no longer be cancelled.'), { statusCode: 409 });
    }
    await slotService.releaseSlots(booking.homestayId, booking.slots, booking.id, { transaction: t });
    await fresh.update({ status: 'cancelled' }, { transaction: t });
  });
  await booking.reload();

  Promise.resolve()
    .then(() => notificationService.notifyBookingCancelled(booking, 'guest'))
    .catch((err) => console.error('[Notify] booking.cancelled failed:', err));

  return success(res, 200, 'Booking cancelled.', booking);
});

module.exports = {
  previewCoupon,
  initiateBooking,
  handlePayUSuccess,
  handlePayUFailure,
  handlePayUWebhook,
  handleSubscriptionCallback,
  getBookingById,
  getMyUpcomingBookings,
  getMyBookingHistory,
  cancelBooking,
};
