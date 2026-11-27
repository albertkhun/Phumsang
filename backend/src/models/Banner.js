const { DataTypes, Model } = require('sequelize');
const { sequelize } = require('../config/db');
const { compact, ref } = require('./serialize');

// Homepage carousel slides, managed by admins. The banner type decides
// where the button leads (see bannerController.ctaFor).
const BANNER_TYPES = ['new_homestay', 'homestay_offer', 'festival_offer', 'promo_code', 'instagram', 'apply_partner'];

class Banner extends Model {
  toJSON() {
    const v = this.get();
    return compact({
      _id: v.id,
      id: v.id,
      type: v.type,
      title: v.title,
      subtitle: v.subtitle,
      image: v.image,
      mobileImage: v.mobileImage,
      buttonText: v.buttonText,
      homestay: ref(v.homestay, v.homestayId),
      coupon: ref(v.coupon, v.couponId),
      offerDetails: v.offerDetails,
      festivalName: v.festivalName,
      externalUrl: v.externalUrl,
      sortOrder: v.sortOrder,
      startsAt: v.startsAt,
      endsAt: v.endsAt,
      status: v.status,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    });
  }
}

Banner.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    type: { type: DataTypes.ENUM(...BANNER_TYPES), allowNull: false },
    title: { type: DataTypes.STRING(160), allowNull: false },
    subtitle: { type: DataTypes.STRING(300), allowNull: false, defaultValue: '' },
    // { url, publicId }
    image: { type: DataTypes.JSON, allowNull: true },
    mobileImage: { type: DataTypes.JSON, allowNull: true },
    buttonText: { type: DataTypes.STRING(60), allowNull: false, defaultValue: '' },
    homestayId: { type: DataTypes.UUID, allowNull: true },
    couponId: { type: DataTypes.UUID, allowNull: true },
    offerDetails: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
    festivalName: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
    externalUrl: { type: DataTypes.STRING(500), allowNull: true },
    sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    startsAt: { type: DataTypes.DATE, allowNull: true },
    endsAt: { type: DataTypes.DATE, allowNull: true },
    status: { type: DataTypes.ENUM('draft', 'active', 'inactive'), allowNull: false, defaultValue: 'draft' },
  },
  {
    sequelize,
    modelName: 'Banner',
    tableName: 'banners',
    indexes: [{ fields: ['status', 'sort_order'] }],
  }
);

Banner.TYPES = BANNER_TYPES;

module.exports = Banner;
