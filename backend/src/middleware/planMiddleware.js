const { Homestay } = require('../models');
const { isPro, hadPro } = require('../services/subscriptionService');

// Gate for Pro-only owner features (Customers, Reports & export).
// Pro owners pass. Owners who had Pro before keep view-only access after
// dropping to Basic: reads pass with the X-Plan-Read-Only header, exports
// (?format=…) are refused. Everyone else gets 402 with code PRO_REQUIRED.
const requirePro = async (req, res, next) => {
  try {
    if (isPro(req.user)) return next();
    if (await hadPro(req.user.id)) {
      if (req.query.format) {
        return res.status(402).json({
          success: false,
          message: 'Exports need the Pro plan. Renew Pro to download reports.',
          errors: null,
          code: 'PRO_REQUIRED',
        });
      }
      req.planReadOnly = true;
      res.set('X-Plan-Read-Only', '1');
      res.set('Access-Control-Expose-Headers', 'X-Plan-Read-Only');
      return next();
    }
    return res.status(402).json({
      success: false,
      message: 'This is a Pro feature. Upgrade to Pro to use it.',
      errors: null,
      code: 'PRO_REQUIRED',
    });
  } catch (err) {
    return next(err);
  }
};

// Managing more than one homestay is a Pro feature: Basic owners can add
// their first homestay only. Runs before the photo upload, so nothing is
// uploaded for a request that will be refused.
const requireCanAddHomestay = async (req, res, next) => {
  try {
    if (isPro(req.user)) return next();
    const count = await Homestay.count({ where: { ownerId: req.user.id } });
    if (count === 0) return next();
    return res.status(402).json({
      success: false,
      message: 'Managing more than one homestay is a Pro feature. Upgrade to Pro to add another homestay.',
      errors: null,
      code: 'PRO_REQUIRED',
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = { requirePro, requireCanAddHomestay };
