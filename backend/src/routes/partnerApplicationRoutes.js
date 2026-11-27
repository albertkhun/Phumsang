const express = require('express');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { applicationLimiter } = require('../middleware/rateLimit');
const { makeUploader } = require('../config/cloudinary');
const {
  submitApplication,
  getMyApplications,
} = require('../controllers/partnerApplicationController');

const router = express.Router();
const uploadPhotos = makeUploader('partner-applications').array('photos', 6);

// Anyone can apply — no account needed (linked to the account when signed in).
router.post('/', applicationLimiter, optionalAuth, uploadPhotos, submitApplication);
router.get('/my', protect, getMyApplications);

module.exports = router;
