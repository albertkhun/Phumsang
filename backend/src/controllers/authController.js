const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const { success, failure } = require('../utils/apiResponse');
const { signToken } = require('../utils/jwt');
const { normalizePhone } = require('../utils/phone');
const { verifyGoogleCredential } = require('../services/googleAuth');
const { User, Homestay } = require('../models');
const { isUnclaimed } = require('../models/User');
const { claimManagedAccount, mergeManagedInto, markInvitesUsed } = require('../services/ownerAccountService');
const { findApplicationByInvite } = require('./partnerApplicationController');
const notificationService = require('../services/notificationService');
const { createHandoffCode, consumeHandoffCode } = require('../services/sessionHandoff');

const BCRYPT_ROUNDS = 10;
// Compared against when the email doesn't exist, so response time doesn't
// reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('phumsang-timing-guard', BCRYPT_ROUNDS);

// The user object every auth endpoint returns.
const authUser = (user) => ({
  id: user.id,
  _id: user.id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone || null,
  avatarUrl: user.avatarUrl || null,
  role: user.role,
  isApprovedOwner: user.isApprovedOwner,
  plan: user.plan,
  planEndsAt: user.planEndsAt || null,
  hasPassword: !!user.passwordHash,
  googleLinked: !!user.googleId,
});

// Who is running an owner's portal on their behalf (see "Manage portal").
const actingAdminInfo = (admin) => (admin ? { id: admin.id, fullName: admin.fullName } : null);

// actingAdmin: the admin opening this owner's portal, if any. Their session
// carries the admin's id in the `act` claim and has no time limit; it stops
// working once the admin or the owner is deactivated (see authMiddleware).
const sessionPayload = (user, extra = {}, actingAdmin = null) => ({
  token: actingAdmin
    ? signToken({ id: user.id, role: user.role, act: actingAdmin.id }, { expiresIn: null })
    : signToken({ id: user.id, role: user.role }),
  // Google sign-ups must add a phone number before they can book.
  needsPhone: !user.phone,
  ...extra,
  user: { ...authUser(user), actingAdmin: actingAdminInfo(actingAdmin) },
});

// @route POST /api/auth/register
// body: { fullName, email, phone, password, confirmPassword }
// @access Public
const register = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password, confirmPassword } = req.body;

  if (password !== confirmPassword) {
    return failure(res, 422, 'Passwords do not match.');
  }
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) {
    return failure(res, 422, 'Enter a valid 10-digit mobile number.');
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    return failure(
      res,
      409,
      isUnclaimed(existing)
        ? "Your owner account isn't set up yet. Open the account link Phumsang sent you."
        : existing.passwordHash
        ? 'An account with this email already exists. Please log in.'
        : 'An account with this email already exists. Continue with Google to sign in.'
    );
  }

  const user = await User.create({
    fullName: fullName.trim(),
    email,
    phone: normalizedPhone,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: 'guest',
  });

  return success(res, 201, 'Account created.', sessionPayload(user, { isNewUser: true }));
});

// @route POST /api/auth/login
// body: { email, password }
// @access Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ where: { email } });

  if (user && isUnclaimed(user)) {
    return failure(res, 400, "Your account isn't set up yet. Open the account link Phumsang sent you.");
  }
  if (user && !user.passwordHash) {
    return failure(res, 400, 'This account uses Google sign-in. Please continue with Google.');
  }

  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) {
    return failure(res, 401, 'Invalid email or password.');
  }
  if (!user.isActive) {
    return failure(res, 403, 'This account has been deactivated.');
  }

  return success(res, 200, 'Logged in successfully.', sessionPayload(user, { isNewUser: false }));
});

// Finds the account for a verified Google profile, linking or creating it.
// Returns { user, isNewUser }.
const findOrCreateGoogleUser = async (profile, extra = {}) => {
  let user = await User.findOne({ where: { googleId: profile.googleId } });
  if (user) return { user, isNewUser: false };

  user = await User.findOne({ where: { email: profile.email } });
  if (user) {
    // Link Google to the existing email account. Google has just proven
    // this person owns the email. If the account was created with a
    // password and the email was never verified, that password may have
    // been set by someone else ("account pre-hijacking"), so remove it —
    // from now on this account signs in with Google.
    const updates = { googleId: profile.googleId, emailVerified: true };
    if (!user.emailVerified) updates.passwordHash = null;
    if (!user.avatarUrl) updates.avatarUrl = profile.avatarUrl;
    if (!user.fullName) updates.fullName = profile.fullName;
    if (!user.phone && extra.phone) updates.phone = extra.phone;
    const firstLogin = isUnclaimed(user);
    await user.update(updates);
    if (firstLogin) await markInvitesUsed(user.id);
    return { user, isNewUser: false };
  }

  user = await User.create({
    fullName: profile.fullName,
    email: profile.email,
    googleId: profile.googleId,
    avatarUrl: profile.avatarUrl,
    emailVerified: true,
    role: 'guest',
    ...extra,
  });
  return { user, isNewUser: true };
};

// @route POST /api/auth/google
// body: { credential }  (ID token from Google Identity Services)
// @access Public
// Logs in an existing user or creates a new guest account.
const googleSignIn = asyncHandler(async (req, res) => {
  const profile = await verifyGoogleCredential(req.body.credential);
  const { user, isNewUser } = await findOrCreateGoogleUser(profile);

  if (!user.isActive) {
    return failure(res, 403, 'This account has been deactivated.');
  }

  return success(
    res,
    200,
    isNewUser ? 'Account created and logged in.' : 'Logged in successfully.',
    sessionPayload(user, { isNewUser })
  );
});

// @route GET /api/auth/me
// @access Private
const getMe = asyncHandler(async (req, res) => {
  return success(res, 200, 'Current user fetched.', {
    ...authUser(req.user),
    actingAdmin: actingAdminInfo(req.actingAdmin),
  });
});

// Which portal a role belongs to; guests stay on the guest site.
const PORTAL_BY_ROLE = { owner: 'owner', admin: 'admin' };

// @route POST /api/auth/handoff
// Called by the guest site right after an owner/admin signs in there.
// Returns a 60-second, single-use code the portal exchanges for its own session.
// @access Private (owner/admin)
const createHandoff = asyncHandler(async (req, res) => {
  const portal = PORTAL_BY_ROLE[req.user.role];
  if (!portal) return failure(res, 403, 'Only owner and admin accounts have a portal.');
  return success(res, 201, 'Handoff code created.', { code: createHandoffCode(req.user.id, portal), portal });
});

// @route POST /api/auth/handoff/exchange
// body: { code, portal }
// @access Public (the code is the credential)
const exchangeHandoff = asyncHandler(async (req, res) => {
  const entry = consumeHandoffCode(req.body.code);
  if (!entry || entry.portal !== req.body.portal) {
    return failure(res, 401, 'This sign-in link has expired. Please sign in again.');
  }
  const user = await User.findByPk(entry.userId);
  if (!user || !user.isActive) return failure(res, 403, 'This account has been deactivated.');
  if (PORTAL_BY_ROLE[user.role] !== entry.portal) {
    return failure(res, 403, 'This account no longer has access to this portal.');
  }
  let actingAdmin = null;
  if (entry.actingAdminId) {
    actingAdmin = await User.findByPk(entry.actingAdminId);
    if (!actingAdmin || !actingAdmin.isActive || actingAdmin.role !== 'admin') {
      return failure(res, 403, 'Your admin account no longer has access.');
    }
  }
  return success(res, 200, 'Logged in successfully.', sessionPayload(user, { isNewUser: false }, actingAdmin));
});

// @route PUT /api/auth/profile
// body: { fullName?, phone? }
// @access Private
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.body;
  const user = req.user;

  if (fullName !== undefined) {
    if (!String(fullName).trim()) return failure(res, 422, 'Full name cannot be empty.');
    user.fullName = String(fullName).trim();
  }
  if (phone !== undefined) {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) return failure(res, 422, 'Enter a valid 10-digit mobile number.');
    user.phone = normalizedPhone;
  }

  await user.save();

  return success(res, 200, 'Profile updated.', authUser(user));
});

// homestayReady: Phumsang had already added a homestay to the account; if
// not, the portal takes the owner to "Add homestay".
const finishInvite = async (res, application, user, { isNewUser, homestayReady }) => {
  await application.update({ ownerUserId: user.id, inviteUsedAt: new Date() });
  await markInvitesUsed(user.id);
  Promise.resolve()
    .then(() => notificationService.notifyOwnerAccountCompleted(user, application))
    .catch((err) => console.error('[Notify] owner.account_completed failed:', err));
  return success(res, 200, 'Owner account ready.', sessionPayload(user, { isNewUser, managed: true, homestayReady }));
};

// The owner claims the account set up for them, in one of three ways:
//   - signed in to an account (sessionUser) → everything moves into that account
//   - Google                            → that Google account, or the existing account it matches
//   - { email, password, ... }          → a new login on the set-up account
const claimInvite = async (req, res, application, sessionUser) => {
  const managed = await User.findByPk(application.ownerUserId);
  if (!managed || !isUnclaimed(managed)) {
    return failure(res, 410, 'This invite link has already been used. Please sign in to the Owner Portal.');
  }
  if (!managed.isActive) return failure(res, 403, 'This account has been deactivated.');
  const homestayReady = (await Homestay.count({ where: { ownerId: managed.id } })) > 0;

  const mergeInto = async (target) => {
    if (!target.isActive) return failure(res, 403, 'This account has been deactivated.');
    if (target.role === 'admin') return failure(res, 409, 'Admin accounts cannot be used as owner accounts.');
    const owner = await mergeManagedInto(managed, target);
    return finishInvite(res, application, owner, { isNewUser: false, homestayReady });
  };

  if (sessionUser) return mergeInto(sessionUser);

  if (req.body.credential) {
    const profile = await verifyGoogleCredential(req.body.credential);
    const existing =
      (await User.findOne({ where: { googleId: profile.googleId } })) ||
      (await User.findOne({ where: { email: profile.email } }));
    if (existing && existing.id !== managed.id) {
      // Their own account: sign in to it the usual way (links Google when
      // only the email matched), then move the homestay into it.
      const { user } = await findOrCreateGoogleUser(profile);
      return mergeInto(user);
    }
    await claimManagedAccount(managed, {
      email: profile.email,
      googleId: profile.googleId,
      emailVerified: true,
      avatarUrl: profile.avatarUrl,
    });
    return finishInvite(res, application, managed, { isNewUser: true, homestayReady });
  }

  const { fullName, password, confirmPassword } = req.body;
  const email = String(req.body.email || application.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure(res, 422, 'Enter a valid email address.');
  if (!password || password.length < 8 || password.length > 72) {
    return failure(res, 422, 'Password must be 8 to 72 characters.');
  }
  if (password !== confirmPassword) return failure(res, 422, 'Passwords do not match.');

  const taken = await User.findOne({ where: { email } });
  if (taken && taken.id !== managed.id) {
    return failure(res, 409, 'An account with this email already exists. Sign in with it to link it to your homestay.');
  }

  await claimManagedAccount(managed, {
    email,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    fullName: String(fullName || '').trim() || null,
    // The link was emailed to this address, so it is confirmed. A typed-in
    // address (link shared by WhatsApp/SMS) is not.
    emailVerified: !!application.email && application.email === email && application.inviteEmailStatus === 'sent',
  });
  return finishInvite(res, application, managed, { isNewUser: true, homestayReady });
};

// @route POST /api/auth/accept-invite
// body: { token } plus ONE of:
//   - Authorization header (already signed in with an existing account)
//   - { credential }                                (Google; phone optional → application phone)
//   - { fullName, phone, password, confirmPassword } (new account with the application email)
// @access Public
// Creates (or upgrades) the owner account for an approved partner application.
const acceptInvite = asyncHandler(async (req, res) => {
  const { application, error } = await findApplicationByInvite(req.body.token);
  if (error) return failure(res, ...error);

  // Login details in the request win over a session: the browser may still be
  // signed in as someone else, and the homestay must not go to that account.
  const sessionUser = req.body.credential || req.body.password ? null : req.user || null;

  // The owner's account was created on approval: claim it instead.
  if (application.ownerUserId) return claimInvite(req, res, application, sessionUser);

  let user = sessionUser;
  let isNewUser = false;

  if (!user && req.body.credential) {
    const profile = await verifyGoogleCredential(req.body.credential);
    const phone = normalizePhone(req.body.phone) || application.contactNumber;
    ({ user, isNewUser } = await findOrCreateGoogleUser(profile, {
      phone,
      fullName: profile.fullName || application.fullName,
    }));
  } else if (!user) {
    const { fullName, phone, password, confirmPassword } = req.body;
    if (!application.email) return failure(res, 400, 'This application has no email. Please continue with Google.');
    if (!String(fullName || '').trim()) return failure(res, 422, 'Full name is required.');
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) return failure(res, 422, 'Enter a valid 10-digit mobile number.');
    if (!password || password.length < 8 || password.length > 72) {
      return failure(res, 422, 'Password must be 8 to 72 characters.');
    }
    if (password !== confirmPassword) return failure(res, 422, 'Passwords do not match.');

    const existing = await User.findOne({ where: { email: application.email } });
    if (existing) {
      return failure(res, 409, 'An account with this email already exists. Sign in with it to link it to your homestay.');
    }
    user = await User.create({
      fullName: String(fullName).trim(),
      email: application.email,
      phone: normalizedPhone,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      // The invite reached this address, so the email is confirmed.
      emailVerified: true,
      role: 'guest',
    });
    isNewUser = true;
  }

  if (!user.isActive) return failure(res, 403, 'This account has been deactivated.');
  if (user.role === 'admin') return failure(res, 409, 'Admin accounts cannot be used as owner accounts.');

  await user.update({
    role: 'owner',
    isApprovedOwner: true,
    ...(user.phone ? {} : { phone: application.contactNumber }),
  });
  await application.update({
    ownerUserId: user.id,
    applicantId: application.applicantId || user.id,
    inviteUsedAt: new Date(),
  });

  Promise.resolve()
    .then(() => notificationService.notifyOwnerAccountCompleted(user, application))
    .catch((err) => console.error('[Notify] owner.account_completed failed:', err));

  return success(res, 200, 'Owner account ready.', sessionPayload(user, { isNewUser }));
});

module.exports = {
  register,
  login,
  googleSignIn,
  getMe,
  updateProfile,
  acceptInvite,
  createHandoff,
  exchangeHandoff,
};
