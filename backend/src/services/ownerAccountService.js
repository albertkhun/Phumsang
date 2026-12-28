const { sequelize, User, Homestay, OwnerSubscription, PartnerApplication, Notification } = require('../models');
const { isUnclaimed } = require('../models/User');
const { syncOwnerPlan } = require('./subscriptionService');

// Owner accounts made when an admin approves an application or adds an owner
// directly, so Phumsang can run the homestay before the owner has a login. The owner claims the account
// from the account link: either it gets their login details, or, when they
// already have a Phumsang account, everything moves into that account.

// Creates an approved owner account with no login yet. The email is left
// blank when another account already uses it: that account takes the homestay
// over once its owner signs in through the account link.
const createManagedOwner = async ({ fullName, phone, email }, transaction) => {
  const taken = email ? await User.findOne({ where: { email }, transaction }) : null;
  return User.create(
    { fullName, phone, email: taken ? null : email || null, role: 'owner', isApprovedOwner: true, emailVerified: false },
    { transaction }
  );
};

// Once an owner has a login, every account link made for them is spent.
const markInvitesUsed = (ownerId) =>
  PartnerApplication.update({ inviteUsedAt: new Date() }, { where: { ownerUserId: ownerId, inviteUsedAt: null } });

// Gives an unclaimed account its login details.
// login: { email, passwordHash?, googleId?, fullName?, emailVerified, avatarUrl? }
const claimManagedAccount = async (managed, login) => {
  if (!isUnclaimed(managed)) throw Object.assign(new Error('This account has already been claimed.'), { statusCode: 410 });
  const updates = {
    email: login.email,
    emailVerified: !!login.emailVerified,
    passwordHash: login.passwordHash || null,
    googleId: login.googleId || null,
  };
  if (login.fullName) updates.fullName = login.fullName;
  if (login.avatarUrl && !managed.avatarUrl) updates.avatarUrl = login.avatarUrl;
  await managed.update(updates);
  return managed;
};

// Moves an unclaimed account's homestays, plan, application and
// notifications into the owner's existing account, then removes it.
// Returns the (now owner) target account.
const mergeManagedInto = async (managed, target) => {
  if (!isUnclaimed(managed)) throw Object.assign(new Error('This account has already been claimed.'), { statusCode: 410 });
  if (target.role === 'admin') {
    throw Object.assign(new Error('Admin accounts cannot be used as owner accounts.'), { statusCode: 409 });
  }
  if (target.id === managed.id) return target;

  await sequelize.transaction(async (transaction) => {
    const from = { where: { ownerId: managed.id }, transaction };
    await Homestay.update({ ownerId: target.id }, from);
    await OwnerSubscription.update({ ownerId: target.id }, from);
    await PartnerApplication.update({ ownerUserId: target.id }, { where: { ownerUserId: managed.id }, transaction });
    await PartnerApplication.update({ applicantId: target.id }, { where: { applicantId: managed.id }, transaction });
    await Notification.update({ recipientId: target.id }, { where: { recipientId: managed.id }, transaction });

    await target.update(
      {
        role: 'owner',
        isApprovedOwner: true,
        ...(target.phone ? {} : { phone: managed.phone }),
      },
      { transaction }
    );
    await managed.destroy({ transaction });
    // Pro (or Basic's one listed homestay) from the subscriptions both had.
    await syncOwnerPlan(target.id, transaction);
  });

  return User.findByPk(target.id);
};

module.exports = { createManagedOwner, markInvitesUsed, claimManagedAccount, mergeManagedInto };
