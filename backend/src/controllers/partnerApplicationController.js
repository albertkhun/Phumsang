const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { PartnerApplication, User } = require('../models');
const env = require('../config/env');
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
    where: { [Op.or]: [{ applicantId: req.user.id }, { email: req.user.email }] },
    order: [['createdAt', 'DESC']],
  });
  return success(res, 200, 'Your applications fetched.', applications);
});

// ── Admin ──────────────────────────────────────────────────────────────────

const withPeople = [
  { model: User, as: 'applicant', attributes: ['id', 'fullName', 'phone', 'email', 'role'] },
  { model: User, as: 'ownerUser', attributes: ['id', 'fullName', 'phone', 'email', 'isActive'] },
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
    PartnerApplication.findAll({ where, include: withPeople, order: [['createdAt', 'DESC']] }),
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

  const { subject, html, text } = templates.approvalEmail(application, inviteUrl);
  const email = application.email
    ? await sendEmail({ to: application.email, subject, html, text })
    : { status: 'failed', error: 'This application has no email address.' };

  await application.update({
    inviteTokenHash: hashToken(token),
    inviteExpiresAt: new Date(Date.now() + INVITE_TTL_MS),
    inviteUsedAt: null,
    inviteEmailStatus: email.status === 'sent' ? 'sent' : email.status === 'not_configured' ? 'not_configured' : 'failed',
  });

  return { inviteUrl, email };
};

const reviewPayload = (application, invite = null) => ({
  application,
  inviteUrl: invite ? invite.inviteUrl : null,
  email: invite ? invite.email : null,
  messages: templates.messagesForApplication(application, invite ? invite.inviteUrl : null),
});

// @route PATCH /api/admin/partner-applications/:id/approve
// @access Private (admin). No reason or report needed.
const approveApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findByPk(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status !== 'pending') {
    return failure(res, 409, `Application is already ${application.status}.`);
  }

  await application.update({
    status: 'approved',
    reviewedById: req.user.id,
    reviewedAt: new Date(),
    reviewNote: String(req.body.reviewNote || ''),
  });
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
// @access Private (admin) — onboard an owner verified offline: creates an
// already-approved record and issues the same single-use account link.
const createOwnerInvite = asyncHandler(async (req, res) => {
  const fullName = String(req.body.fullName || '').trim();
  const contactNumber = normalizePhone(req.body.contactNumber);
  const email = String(req.body.email || '').trim().toLowerCase();
  const homestayName = String(req.body.homestayName || '').trim();
  const location = String(req.body.location || '').trim();

  if (!fullName) return failure(res, 400, 'Owner name is required.');
  if (!homestayName) return failure(res, 400, 'Homestay name is required.');
  if (!isEmail(email)) return failure(res, 400, 'Enter a valid email address.');
  if (!contactNumber) return failure(res, 400, 'Enter a valid 10-digit mobile number.');

  const existingUser = await User.findOne({ where: { email } });
  if (existingUser && existingUser.role === 'admin') {
    return failure(res, 409, 'This email belongs to an admin account and cannot be used for an owner.');
  }
  if (existingUser && existingUser.role === 'owner') {
    return failure(res, 409, 'An owner account with this email already exists.');
  }

  const pending = await PartnerApplication.findOne({
    where: { status: 'pending', [Op.or]: [{ email }, { contactNumber }] },
  });
  if (pending) {
    return failure(res, 409, `There is already a pending application from this person (${pending.homestayName}). Approve that application instead.`);
  }

  const unused = await PartnerApplication.findOne({
    where: { status: 'approved', email, inviteUsedAt: null, ownerUserId: null },
  });
  if (unused) {
    return failure(res, 409, `An account link for this email already exists (${unused.homestayName}). Open it under Approved to create a new link.`);
  }

  const application = await PartnerApplication.create({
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
  });
  const invite = await issueInvite(application);

  background('application.approved', () => notificationService.notifyApplicationReviewed(application, req.user));

  return success(res, 201, 'Owner account link created.', reviewPayload(application, invite));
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
  rejectApplication,
  getInvite,
  getMyApprovedApplication,
  findApplicationByInvite,
};
