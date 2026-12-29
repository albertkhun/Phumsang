const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { pageOf } = require('../utils/paging');
const { sequelize, PartnerApplication, User, Homestay } = require('../models');
const { isUnclaimed } = require('../models/User');
const { createManagedOwner } = require('../services/ownerAccountService');
const env = require('../config/env');
const { cloudinary } = require('../config/cloudinary');
const { normalizePhone } = require('../utils/phone');
const { sendEmail } = require('../services/mailer');
const templates = require('../services/messageTemplates');
const notificationService = require('../services/notificationService');

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const background = (label, fn) =>
  Promise.resolve()
    .then(fn)
    .catch((err) => console.error(`[Notify] ${label} failed:`, err));

// @route POST /api/partner-applications
// @access Public (no account needed; linked to the user when signed in)
const submitApplication = asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || '').trim();
  const contactNumber = normalizePhone(req.body.contactNumber);
  const email = String(req.body.email || '').trim().toLowerCase();
  const homestayName = String(req.body.homestayName || '').trim();
  const location = String(req.body.location || '').trim();

  if (!fullName) return failure(res, 400, 'Full name is required.');
  if (!contactNumber) return failure(res, 400, 'Enter a valid 10-digit mobile number.');
  if (!isEmail(email)) return failure(res, 400, 'Enter a valid email address.');
  if (!homestayName) return failure(res, 400, 'Homestay name is required.');
  if (!location) return failure(res, 400, 'Homestay location is required.');

  // One pending application per person (by account, email or phone).
  const who = [{ email }, { contactNumber }];
  if (req.user) who.push({ applicantId: req.user.id });
  const existingPending = await PartnerApplication.findOne({ where: { status: 'pending', [Op.or]: who } });
  if (existingPending) {
    return failure(res, 409, 'You already have a pending partner application. We will contact you soon.');
  }

  const photos = (req.files || []).map((f) => ({ url: f.path, publicId: f.filename }));

  const application = await PartnerApplication.create({
    applicantId: req.user ? req.user.id : null,
    fullName,
    contactNumber,
    email,
    homestayName,
    location,
    photos,
  });

  background('application.submitted', () => notificationService.notifyApplicationSubmitted(application));

  return success(res, 201, 'Partner application submitted.', application);
});

// @route GET /api/partner-applications/my
// @access Private — applications made from this account or with its email
const getMyApplications = asyncHandler(async (req, res) => {
  const applications = await PartnerApplication.findAll({
    // An account without an email (not claimed yet) must not match every
    // application that has no email.
    where: { [Op.or]: [{ applicantId: req.user.id }, ...(req.user.email ? [{ email: req.user.email }] : [])] },
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Your applications fetched.', applications);
});

// ── Admin ──────────────────────────────────────────────────────────────────

const withPeople = [
  { model: User, as: 'applicant', attributes: ['id', 'fullName', 'phone', 'email', 'role'] },
  { model: User, as: 'ownerUser', attributes: ['id', 'fullName', 'phone', 'email', 'isActive', 'isApprovedOwner', 'passwordHash', 'googleId'] },
];

// @route GET /api/admin/partner-applications?status=&q=
// @access Private (admin)
const listApplications = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const q = String(req.query.q || '').trim();
  const where = {};
  if (['pending', 'approved', 'rejected'].includes(status)) where.status = status;
  if (q) {
    const like = { [Op.like]: `%${escapeLike(q)}%` };
    where[Op.or] = [
      { fullName: like },
      { contactNumber: like },
      { email: like },
      { homestayName: like },
      { location: like },
    ];
  }
  const [applications, counts] = await Promise.all([
    PartnerApplication.findAll({
      where,
      include: withPeople,
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      ...pageOf(req.query, 200),
    }),
    PartnerApplication.count({ group: ['status'] }),
  ]);
  return success(res, 200, 'Applications fetched.', {
    items: applications,
    counts: Object.fromEntries(counts.map((c) => [c.status, c.count])),
  });
});

// @route GET /api/admin/partner-applications/:id
// @access Private (admin) — includes prefilled WhatsApp/SMS messages
const getApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findByPk(req.params.id, { include: withPeople });
  if (!application) return failure(res, 404, 'Application not found.');
  return success(res, 200, 'Application fetched.', {
    ...application.toJSON(),
    messages: templates.messagesForApplication(application),
  });
});

// Creates a fresh single-use invite, emails it, and returns the link once.
const issueInvite = async (application) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const inviteUrl = `${env.ownerPortalUrl}/accept-invite?token=${token}`;

  // No email (e.g. an owner an admin set up by phone): the link is shared by
  // WhatsApp/SMS only, so there is nothing to send or report.
  let email = null;
  if (application.email) {
    const { subject, html, text } = templates.approvalEmail(application, inviteUrl);
    email = await sendEmail({ to: application.email, subject, html, text });
  }

  await application.update({
    inviteTokenHash: hashToken(token),
    inviteExpiresAt: new Date(Date.now() + INVITE_TTL_MS),
    inviteUsedAt: null,
    inviteEmailStatus: !email ? null : email.status === 'sent' ? 'sent' : email.status === 'not_configured' ? 'not_configured' : 'failed',
  });

  return { inviteUrl, email };
};

const reviewPayload = (application, invite = null) => ({
  application,
  inviteUrl: invite ? invite.inviteUrl : null,
  email: invite ? invite.email : null,
  messages: templates.messagesForApplication(application, invite ? invite.inviteUrl : null),
});

// The owner account an approved application belongs to, created now so the
// owner is listed and the team can manage their portal before they sign in.
// Returns null when the applicant already runs an owner account: the account
// link adds this homestay to it, so they are not listed twice.
const ownerForApproval = async (application, transaction) => {
  const { applicantId, email, contactNumber, fullName } = application;
  const matches = await User.findAll({
    where: {
      role: 'owner',
      [Op.or]: [{ phone: contactNumber }, ...(email ? [{ email }] : []), ...(applicantId ? [{ id: applicantId }] : [])],
    },
    transaction,
  });
  // Set up earlier for the same email and still without a login: share it.
  // Not on a phone match alone, which doesn't prove it is the same person.
  const waiting = matches.find((u) => isUnclaimed(u) && email && u.email === email);
  if (waiting) return waiting;
  if (matches.length) return null;
  return createManagedOwner({ fullName, phone: contactNumber, email }, transaction);
};

// @route PATCH /api/admin/partner-applications/:id/approve
// @access Private (admin). No reason or report needed.
const approveApplication = asyncHandler(async (req, res) => {
  const { application, error } = await sequelize.transaction(async (transaction) => {
    // Locked, so approving twice at once can't create two owners.
    const app = await PartnerApplication.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!app) return { error: [404, 'Application not found.'] };
    if (app.status !== 'pending') return { error: [409, `Application is already ${app.status}.`] };

    const owner = await ownerForApproval(app, transaction);
    await app.update(
      {
        status: 'approved',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
        reviewNote: String(req.body.reviewNote || ''),
        ownerUserId: owner ? owner.id : null,
      },
      { transaction }
    );
    return { application: app };
  });
  if (error) return failure(res, ...error);
  const invite = await issueInvite(application);

  background('application.approved', () => notificationService.notifyApplicationReviewed(application, req.user));

  return success(res, 200, 'Application approved. Owner account link created.', reviewPayload(application, invite));
});

// @route POST /api/admin/partner-applications/:id/invite
// @access Private (admin) — new link (e.g. expired or email lost). Old link stops working.
const regenerateInvite = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findByPk(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status !== 'approved') return failure(res, 409, 'Only approved applications have an invite link.');
  if (application.inviteUsedAt) return failure(res, 409, 'The owner account has already been created.');

  const invite = await issueInvite(application);
  return success(res, 200, 'New owner account link created.', reviewPayload(application, invite));
});

// @route POST /api/admin/partner-applications
// body: { fullName, homestayName, contactNumber, email?, location? }
// @access Private (admin) — onboard an owner verified offline. The owner
// account is created now (no login yet), so the team can set up and run the
// homestay through "Manage portal"; the owner claims it from the single-use
// account link, sent by WhatsApp/SMS (and email when there is one).
const createOwnerInvite = asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || '').trim();
  const contactNumber = normalizePhone(req.body.contactNumber);
  const email = String(req.body.email || '').trim().toLowerCase() || null;
  const homestayName = String(req.body.homestayName || '').trim();
  const location = String(req.body.location || '').trim();

  if (!fullName) return failure(res, 400, 'Owner name is required.');
  if (!homestayName) return failure(res, 400, 'Homestay name is required.');
  if (!contactNumber) return failure(res, 400, 'Enter a valid 10-digit mobile number.');
  if (email && !isEmail(email)) return failure(res, 400, 'Enter a valid email address, or leave it blank.');

  if (email && (await User.findOne({ where: { email } }))) {
    return failure(
      res,
      409,
      'This email already has a Phumsang account. Leave the email blank: the owner can sign in with that account when they open the link, and the homestay moves to it.'
    );
  }

  const ownerWithPhone = await User.findOne({ where: { phone: contactNumber, role: 'owner' } });
  if (ownerWithPhone) {
    return failure(res, 409, `An owner account with this phone number already exists (${ownerWithPhone.fullName}).`);
  }

  const pending = await PartnerApplication.findOne({
    where: { status: 'pending', [Op.or]: [{ contactNumber }, ...(email ? [{ email }] : [])] },
  });
  if (pending) {
    return failure(res, 409, `There is already a pending application from this person (${pending.homestayName}). Approve that application instead.`);
  }

  const unused = await PartnerApplication.findOne({
    where: {
      status: 'approved',
      inviteUsedAt: null,
      [Op.or]: [{ contactNumber }, ...(email ? [{ email }] : [])],
    },
  });
  if (unused) {
    return failure(res, 409, `An account link for this owner already exists (${unused.homestayName}). Open it under Approved to create a new link.`);
  }

  const { owner, application } = await sequelize.transaction(async (transaction) => {
    const created = await createManagedOwner({ fullName, phone: contactNumber, email }, transaction);
    const app = await PartnerApplication.create(
      {
        fullName,
        contactNumber,
        email,
        homestayName,
        location: location || null,
        photos: [],
        status: 'approved',
        source: 'admin',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
        reviewNote: 'Created by admin',
        ownerUserId: created.id,
      },
      { transaction }
    );
    return { owner: created, application: app };
  });
  const invite = await issueInvite(application);

  background('application.approved', () => notificationService.notifyApplicationReviewed(application, req.user));

  return success(res, 201, 'Owner account created.', { ...reviewPayload(application, invite), ownerId: owner.id });
});

// @route PATCH /api/admin/partner-applications/:id/reject
// @access Private (admin). No reason required.
const rejectApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findByPk(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status !== 'pending') {
    return failure(res, 409, `Application is already ${application.status}.`);
  }

  await application.update({
    status: 'rejected',
    reviewedById: req.user.id,
    reviewedAt: new Date(),
    reviewNote: String(req.body.reviewNote || ''),
  });

  const { subject, html, text } = templates.rejectionEmail(application);
  const email = application.email ? await sendEmail({ to: application.email, subject, html, text }) : null;

  background('application.rejected', () => notificationService.notifyApplicationReviewed(application, req.user));

  return success(res, 200, 'Application rejected.', { ...reviewPayload(application), email });
});

// @route DELETE /api/admin/partner-applications/:id
// @access Private (admin) — removes a reviewed application and its photos from
// the history. The owner's account, homestays and bookings are not touched.
const deleteApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findByPk(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status === 'pending') {
    return failure(res, 409, 'Approve or reject this application before deleting it.');
  }
  // Account links are created from this record: without it, an owner who
  // hasn't claimed their account could never sign in.
  if (application.ownerUserId && !application.inviteUsedAt) {
    return failure(res, 409, "This owner hasn't set up their sign-in yet, and their account link depends on this record. Delete it after they do.");
  }

  const photos = application.photos || [];
  await application.destroy();
  await Promise.all(
    photos
      .filter((p) => p.publicId)
      .map((p) =>
        cloudinary.uploader
          .destroy(p.publicId)
          .catch((err) => console.warn('[cloudinary] application photo delete failed:', p.publicId, err.message))
      )
  );

  return success(res, 200, 'Application deleted.', { _id: req.params.id });
});

// ── Invite lookup (used by the owner portal's accept-invite page) ───────────

// Returns the approved application for a valid, unused, unexpired token.
const findApplicationByInvite = async (token) => {
  if (!token) return { error: [400, 'Missing invite token.'] };
  const application = await PartnerApplication.findOne({ where: { inviteTokenHash: hashToken(token) } });
  if (!application || application.status !== 'approved') return { error: [404, 'This invite link is not valid.'] };
  if (application.inviteUsedAt) return { error: [410, 'This invite link has already been used. Please sign in to the Owner Portal.'] };
  if (application.inviteExpiresAt && application.inviteExpiresAt < new Date()) {
    return { error: [410, 'This invite link has expired. Please ask Phumsang for a new link.'] };
  }
  return { application };
};

// @route GET /api/auth/invite/:token
// @access Public
const getInvite = asyncHandler(async (req, res) => {
  const { application, error } = await findApplicationByInvite(req.params.token);
  if (error) return failure(res, ...error);
  return success(res, 200, 'Invite is valid.', {
    fullName: application.fullName,
    email: application.email,
    contactNumber: application.contactNumber,
    homestayName: application.homestayName,
    location: application.location,
    expiresAt: application.inviteExpiresAt,
    // The owner's account already exists; they only choose how to sign in.
    managed: !!application.ownerUserId,
    // Phumsang has already added a homestay to it.
    homestayReady: !!application.ownerUserId && (await Homestay.count({ where: { ownerId: application.ownerUserId } })) > 0,
  });
});

// @route GET /api/owner/application
// @access Private (owner) — the approved application, to prefill "Add homestay"
const getMyApprovedApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findOne({
    where: { ownerUserId: req.user.id, status: 'approved' },
    order: [['reviewedAt', 'DESC']],
  });
  return success(res, 200, 'Application fetched.', application);
});

module.exports = {
  submitApplication,
  getMyApplications,
  listApplications,
  getApplication,
  approveApplication,
  regenerateInvite,
  createOwnerInvite,
  deleteApplication,
  rejectApplication,
  getInvite,
  getMyApprovedApplication,
  findApplicationByInvite,
};
