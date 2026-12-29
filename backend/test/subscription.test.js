const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { useTestEnv } = require('./helpers/env');

useTestEnv('phumsang_subscription_test');
const { startApp, countBy } = require('./helpers/app');

let t;
let admin;
before(async () => {
  t = await startApp();
  admin = await t.createAdmin();
});
after(() => t.stop());

const pendingPlan = async () => {
  const { user } = await t.createOwner({ plan: 'basic', planEndsAt: null });
  const sub = await t.OwnerSubscription.create({
    ownerId: user.id, months: 1, amount: 499, gstAmount: 76, discountPercent: 0,
    source: 'online', status: 'pending_payment', payuTxnId: `SUB-${user.id.slice(0, 18)}`,
  });
  const pay = (fields = {}) => t.webhook(t.signedPayU({ txnid: sub.payuTxnId, udf1: sub.id, udf2: 'subscription', amount: '499.00', ...fields }));
  return { user, sub, pay };
};

test('the same plan payment arriving 8 times activates Pro once', async () => {
  const { user, sub, pay } = await pendingPlan();
  const res = await Promise.all(Array.from({ length: 8 }, () => pay()));
  assert.deepEqual(countBy(res.map((r) => r.body.outcome)), { activated: 1, already: 7 });
  await user.reload();
  await sub.reload();
  assert.equal(sub.status, 'active');
  assert.equal(user.plan, 'pro');
  const days = (new Date(user.planEndsAt) - Date.now()) / 864e5;
  assert.ok(days > 27 && days < 32, `one month, got ${days} days`);
});

test('a failure result racing a success never switches off a paid plan', async () => {
  for (let i = 0; i < 20; i += 1) {
    const { user, sub, pay } = await pendingPlan();
    await Promise.all(i % 2 ? [pay(), pay({ status: 'failure' })] : [pay({ status: 'failure' }), pay()]);
    await sub.reload();
    await user.reload();
    assert.deepEqual([sub.status, user.plan], ['active', 'pro']);
  }
});

test('money taken with the wrong amount, or for a cancelled plan, alerts an admin', async () => {
  const wrong = await pendingPlan();
  assert.equal((await wrong.pay({ amount: '1.00' })).body.outcome, 'rejected');
  const cancelled = await pendingPlan();
  await cancelled.sub.update({ status: 'cancelled' });
  assert.equal((await cancelled.pay()).body.outcome, 'rejected');
  // PayU repeats its webhooks: still one alert each.
  await cancelled.pay();
  const alerts = await t.Notification.findAll({ where: { recipientId: admin.user.id, type: 'plan.payment_problem' } });
  assert.equal(alerts.length, 2);
  await wrong.user.reload();
  assert.equal(wrong.user.plan, 'basic');
});
