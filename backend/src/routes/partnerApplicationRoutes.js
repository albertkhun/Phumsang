const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { makeUploader } = require('../config/cloudinary');
const {
  submitApplication,
  getMyApplications,
} = require('../controllers/partnerApplicationController');

const router = express.Router();
const uploadPhotos = makeUploader('partner-applications').array('photos', 6);

router.use(protect);

router.post('/', uploadPhotos, submitApplication);
router.get('/my', getMyApplications);

module.exports = router;
