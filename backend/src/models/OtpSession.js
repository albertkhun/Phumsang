const mongoose = require('mongoose');

// Only used meaningfully in DEV_MODE. When Twilio Verify is active, Twilio
// manages OTP issuance/verification itself and this collection is bypassed.
const otpSessionSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true },
    code: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    consumed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

otpSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('OtpSession', otpSessionSchema);
