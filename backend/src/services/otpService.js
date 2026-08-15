const twilio = require('twilio');
const env = require('../config/env');
const OtpSession = require('../models/OtpSession');

let twilioClient = null;
const getTwilioClient = () => {
  if (!twilioClient) {
    twilioClient = twilio(env.twilio.accountSid, env.twilio.authToken);
  }
  return twilioClient;
};

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes, dev mode only

/**
 * Sends an OTP to the given phone number.
 * DEV_MODE=true  -> stores a session locally, always issues DEV_OTP.
 * DEV_MODE=false -> delegates to Twilio Verify.
 */
const sendOtp = async (phone) => {
  if (env.devMode) {
    await OtpSession.findOneAndUpdate(
      { phone, consumed: false },
      {
        phone,
        code: env.devOtp,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        consumed: false,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return { channel: 'dev', devOtp: env.devOtp };
  }

  const verification = await getTwilioClient()
    .verify.v2.services(env.twilio.verifyServiceSid)
    .verifications.create({ to: phone, channel: 'sms' });

  return { channel: 'sms', status: verification.status };
};

/**
 * Verifies an OTP for the given phone number.
 * DEV_MODE=true  -> accepts DEV_OTP for ANY phone number, per spec.
 * DEV_MODE=false -> delegates to Twilio Verify.
 * Returns boolean.
 */
const verifyOtp = async (phone, code) => {
  if (env.devMode) {
    // Per spec: DEV_OTP must work for every phone number, regardless of
    // whether sendOtp was called first - this keeps local/dev testing simple.
    if (code === env.devOtp) return true;

    const session = await OtpSession.findOne({ phone, consumed: false }).sort({ createdAt: -1 });
    if (session && session.code === code && session.expiresAt > new Date()) {
      session.consumed = true;
      await session.save();
      return true;
    }
    return false;
  }

  const check = await getTwilioClient()
    .verify.v2.services(env.twilio.verifyServiceSid)
    .verificationChecks.create({ to: phone, code });

  return check.status === 'approved';
};

module.exports = { sendOtp, verifyOtp };
