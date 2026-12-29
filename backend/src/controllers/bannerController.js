const asyncHandler = require('express-async-handler');
const { Op } = require('sequelize');
const { success, failure } = require('../utils/apiResponse');
const { sequelize, Banner, Homestay, Coupon } = require('../models');
const { cloudinary } = require('../config/cloudinary');

// Banner Management: the homepage marketing carousel.
//
// | Type            | Button goes to   | Needs                       |
// |-----------------|------------------|-----------------------------|
// | new_homestay    | the homestay     | homestay                    |
// | homestay_offer  | the homestay     | homestay (+ offer, coupon)  |
// | festival_offer  | Explore page     | festival name (+ coupon)    |
// | promo_code      | Explore + copy   | coupon                      |
// | instagram       | external URL     | Instagram URL               |
// | apply_partner   | /become-partner  | —                           |

const NEEDS_HOMESTAY = ['new_homestay', 'homestay_offer'];
const DEFAULT_BUTTON = {
  new_homestay: 'Explore Homestay',
  homestay_offer: 'Book Now',
  festival_offer: 'Explore Offers',
  promo_code: 'Copy Code',
  instagram: 'Follow on Instagram',
  apply_partner: 'Apply as Partner',
};

// Where the banner's button leads.
const ctaFor = (banner) => {
  const code = banner.coupon ? banner.coupon.code : null;
  switch (banner.type) {
    case 'new_homestay':
    case 'homestay_offer':
      return { kind: 'internal', href: banner.homestay?.slug ? `/${banner.homestay.slug}` : `/homestays/${banner.homestayId}`, code };
    case 'festival_offer':
      return { kind: 'internal', href: '/explore', code };
    case 'promo_code':
      return { kind: 'copy', href: '/explore', code };
    case 'instagram':
      return { kind: 'external', href: banner.externalUrl };
    case 'apply_partner':
      return { kind: 'internal', href: '/become-partner' };
    default:
      return null;
  }
};

const bannerInclude = [
  { model: Homestay, as: 'homestay', attributes: ['id', 'title', 'slug', 'status'] },
  { model: Coupon, as: 'coupon', attributes: ['id', 'code', 'isActive', 'endsAt', 'startsAt', 'description'] },
];

const withCta = (banner) => ({ ...banner.toJSON(), buttonText: banner.buttonText || DEFAULT_BUTTON[banner.type], cta: ctaFor(banner) });

const isLiveNow = (b, now) => (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt >= now);
const couponUsable = (c, now) => c && c.isActive && (!c.startsAt || c.startsAt <= now) && (!c.endsAt || c.endsAt >= now);

// @route GET /api/banners
// @access Public — only active banners inside their schedule, whose linked
// homestay/coupon is still valid, in display order.
const listPublicBanners = asyncHandler(async (req, res) => {
  // Same for every visitor: let browsers reuse the carousel for a minute.
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  const now = new Date();
  const banners = await Banner.findAll({
    where: {
      status: 'active',
      [Op.and]: [
        { [Op.or]: [{ startsAt: null }, { startsAt: { [Op.lte]: now } }] },
        { [Op.or]: [{ endsAt: null }, { endsAt: { [Op.gte]: now } }] },
      ],
    },
    include: bannerInclude,
    order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
  });
  const valid = banners.filter((b) => {
    if (!b.image) return false;
    if (NEEDS_HOMESTAY.includes(b.type) && (!b.homestay || b.homestay.status !== 'active')) return false;
    if (b.type === 'promo_code' && !couponUsable(b.coupon, now)) return false;
    if (b.couponId && b.type !== 'promo_code' && !couponUsable(b.coupon, now)) {
      // Expired/inactive coupon on an offer banner: keep the banner, drop the code.
      b.setDataValue('coupon', null);
      b.coupon = null;
    }
    return true;
  });
  return success(res, 200, 'Banners fetched.', valid.map(withCta));
});

// @route GET /api/admin/banners
const listBanners = asyncHandler(async (req, res) => {
  const banners = await Banner.findAll({ include: bannerInclude, order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']] });
  const now = new Date();
  return success(
    res,
    200,
    'Banners fetched.',
    banners.map((b) => ({
      ...withCta(b),
      // What visitors see right now.
      liveState:
        b.status !== 'active'
          ? b.status
          : b.startsAt && b.startsAt > now
            ? 'scheduled'
            : b.endsAt && b.endsAt < now
              ? 'expired'
              : isLiveNow(b, now)
                ? 'live'
                : 'inactive',
    }))
  );
});

const parseDate = (v) => {
  if (v === undefined) return undefined;
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
};
const emptyToNull = (v) => (v === undefined ? undefined : v === '' || v === 'null' ? null : v);

// Validates a create/update form (multipart, so everything is a string).
const parseBanner = async (body, existing) => {
  const merged = { ...(existing ? existing.get() : {}), ...body };
  const errors = [];

  const type = merged.type;
  if (!Banner.TYPES.includes(type)) errors.push('Choose a banner type.');
  const title = String(merged.title || '').trim();
  if (!title) errors.push('Title is required.');
  const status = merged.status || 'draft';
  if (!['draft', 'active', 'inactive'].includes(status)) errors.push('Invalid status.');

  const values = {
    type,
    title: title.slice(0, 160),
    subtitle: String(merged.subtitle || '').trim().slice(0, 300),
    buttonText: String(merged.buttonText || '').trim().slice(0, 60),
    offerDetails: String(merged.offerDetails || '').trim().slice(0, 200),
    festivalName: String(merged.festivalName || '').trim().slice(0, 80),
    status,
  };

  const homestayId = emptyToNull(body.homestayId);
  const couponId = emptyToNull(body.couponId);
  const externalUrl = emptyToNull(body.externalUrl);
  if (homestayId !== undefined) values.homestayId = homestayId;
  if (couponId !== undefined) values.couponId = couponId;
  if (externalUrl !== undefined) values.externalUrl = externalUrl;

  const startsAt = parseDate(body.startsAt);
  const endsAt = parseDate(body.endsAt);
  if (startsAt === 'invalid' || endsAt === 'invalid') errors.push('Invalid start or end date.');
  if (startsAt !== undefined && startsAt !== 'invalid') values.startsAt = startsAt;
  if (endsAt !== undefined && endsAt !== 'invalid') values.endsAt = endsAt;
  const s = values.startsAt !== undefined ? values.startsAt : merged.startsAt;
  const e = values.endsAt !== undefined ? values.endsAt : merged.endsAt;
  if (s && e && s !== 'invalid' && e !== 'invalid' && e <= s) errors.push('End date must be after the start date.');

  if (body.sortOrder !== undefined && body.sortOrder !== '') values.sortOrder = Number(body.sortOrder) || 0;

  // Type-specific requirements
  const finalHomestayId = values.homestayId !== undefined ? values.homestayId : merged.homestayId;
  const finalCouponId = values.couponId !== undefined ? values.couponId : merged.couponId;
  const finalUrl = values.externalUrl !== undefined ? values.externalUrl : merged.externalUrl;
  if (NEEDS_HOMESTAY.includes(type)) {
    if (!finalHomestayId) errors.push('Select the homestay this banner promotes.');
    else if (!(await Homestay.findByPk(finalHomestayId, { attributes: ['id'] }))) errors.push('Selected homestay not found.');
  }
  if (type === 'promo_code' && !finalCouponId) errors.push('Select the coupon to promote.');
  if (finalCouponId && !(await Coupon.findByPk(finalCouponId, { attributes: ['id'] }))) errors.push('Selected coupon not found.');
  if (type === 'festival_offer' && !values.festivalName) errors.push('Festival name is required.');
  if (type === 'instagram') {
    if (!finalUrl || !/^https:\/\/\S+$/i.test(finalUrl)) errors.push('Enter the Instagram link (starting with https://).');
  }

  if (errors.length) {
    const err = new Error(errors.join(' '));
    err.statusCode = 422;
    throw err;
  }
  // Clear links that don't apply to the type.
  if (!NEEDS_HOMESTAY.includes(type)) values.homestayId = null;
  if (!['homestay_offer', 'festival_offer', 'promo_code'].includes(type)) values.couponId = null;
  if (type !== 'instagram') values.externalUrl = null;
  return values;
};

const uploaded = (files, field) => {
  const f = files && files[field] && files[field][0];
  return f ? { url: f.path, publicId: f.filename } : undefined;
};

const destroyImage = async (img) => {
  if (img && img.publicId) {
    try {
      await cloudinary.uploader.destroy(img.publicId);
    } catch (err) {
      console.warn('[banner] Could not delete image', img.publicId, err.message);
    }
  }
};

// Pictures already uploaded for a request that is then refused.
const discardUploads = (files) => Promise.all(['image', 'mobileImage'].map((field) => destroyImage(uploaded(files, field))));

const parseOrDiscard = async (req, existing) => {
  try {
    return await parseBanner(req.body, existing);
  } catch (err) {
    await discardUploads(req.files);
    throw err;
  }
};

// @route POST /api/admin/banners  (multipart: image, mobileImage + fields)
const createBanner = asyncHandler(async (req, res) => {
  const values = await parseOrDiscard(req, null);
  const image = uploaded(req.files, 'image');
  if (!image) {
    await discardUploads(req.files);
    return failure(res, 422, 'Banner image is required.');
  }
  const last = await Banner.max('sortOrder');
  const banner = await Banner.create({
    ...values,
    image,
    mobileImage: uploaded(req.files, 'mobileImage') || null,
    sortOrder: values.sortOrder !== undefined ? values.sortOrder : (Number(last) || 0) + 1,
  });
  const fresh = await Banner.findByPk(banner.id, { include: bannerInclude });
  return success(res, 201, 'Banner created.', withCta(fresh));
});

// @route PUT /api/admin/banners/:id  (multipart; images optional; removeMobileImage=true)
const updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByPk(req.params.id);
  if (!banner) {
    await discardUploads(req.files);
    return failure(res, 404, 'Banner not found.');
  }
  const values = await parseOrDiscard(req, banner);

  const image = uploaded(req.files, 'image');
  const mobileImage = uploaded(req.files, 'mobileImage');
  const replaced = [];
  if (image) {
    replaced.push(banner.image);
    values.image = image;
  }
  if (mobileImage || req.body.removeMobileImage === 'true') {
    replaced.push(banner.mobileImage);
    values.mobileImage = mobileImage || null;
  }
  await banner.update(values);
  // Only now is nothing showing the old pictures.
  await Promise.all(replaced.map(destroyImage));
  const fresh = await Banner.findByPk(banner.id, { include: bannerInclude });
  return success(res, 200, 'Banner updated.', withCta(fresh));
});

// @route PATCH /api/admin/banners/:id/status  body: { status }
const setBannerStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['draft', 'active', 'inactive'].includes(status)) return failure(res, 400, 'Invalid status.');
  const banner = await Banner.findByPk(req.params.id);
  if (!banner) return failure(res, 404, 'Banner not found.');
  await banner.update({ status });
  return success(res, 200, 'Banner status updated.', banner);
});

// @route PATCH /api/admin/banners/reorder  body: { ids: [bannerId, ...] } in display order
const reorderBanners = asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : null;
  if (!ids || ids.length === 0) return failure(res, 400, 'ids must list the banners in display order.');
  await sequelize.transaction(async (t) => {
    for (let i = 0; i < ids.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Banner.update({ sortOrder: i + 1 }, { where: { id: ids[i] }, transaction: t });
    }
  });
  return success(res, 200, 'Banner order saved.', { ids });
});

// @route DELETE /api/admin/banners/:id
const deleteBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByPk(req.params.id);
  if (!banner) return failure(res, 404, 'Banner not found.');
  await banner.destroy();
  await Promise.all([banner.image, banner.mobileImage].map(destroyImage));
  return success(res, 200, 'Banner deleted.', { id: banner.id });
});

module.exports = {
  listPublicBanners,
  listBanners,
  createBanner,
  updateBanner,
  setBannerStatus,
  reorderBanners,
  deleteBanner,
};
