const asyncHandler = require('express-async-handler');
const { success, failure } = require('../utils/apiResponse');
const PartnerApplication = require('../models/PartnerApplication');
const User = require('../models/User');

// @route POST /api/partner-applications
// @access Private (guest)
const submitApplication = asyncHandler(async (req, res) => {
  const { fullName, contactNumber, homestayName } = req.body;

  if (!fullName || !contactNumber || !homestayName) {
    return failure(res, 400, 'Full name, contact number, and homestay name are required.');
  }

  const existingPending = await PartnerApplication.findOne({
    applicant: req.user._id,
    status: 'pending',
  });
  if (existingPending) {
    return failure(res, 409, 'You already have a pending partner application.');
  }

  const photos = (req.files || []).map((f) => ({ url: f.path, publicId: f.filename }));

  const application = await PartnerApplication.create({
    applicant: req.user._id,
    fullName,
    contactNumber,
    homestayName,
    photos,
  });

  return success(res, 201, 'Partner application submitted.', application);
});

// @route GET /api/partner-applications/my
// @access Private (guest)
const getMyApplications = asyncHandler(async (req, res) => {
  const applications = await PartnerApplication.find({ applicant: req.user._id }).sort({
    createdAt: -1,
  });
  return success(res, 200, 'Your applications fetched.', applications);
});

// @route GET /api/admin/partner-applications
// @access Private (admin)
const listApplications = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = status ? { status } : {};
  const applications = await PartnerApplication.find(filter)
    .populate('applicant', 'fullName phone role')
    .sort({ createdAt: -1 });
  return success(res, 200, 'Applications fetched.', applications);
});

// @route PATCH /api/admin/partner-applications/:id/approve
// @access Private (admin)
const approveApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findById(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status !== 'pending') {
    return failure(res, 409, `Application is already ${application.status}.`);
  }

  application.status = 'approved';
  application.reviewedBy = req.user._id;
  application.reviewNote = req.body.reviewNote || '';
  await application.save();

  await User.findByIdAndUpdate(application.applicant, {
    role: 'owner',
    isApprovedOwner: true,
  });

  return success(res, 200, 'Application approved. User is now an Owner.', application);
});

// @route PATCH /api/admin/partner-applications/:id/reject
// @access Private (admin)
const rejectApplication = asyncHandler(async (req, res) => {
  const application = await PartnerApplication.findById(req.params.id);
  if (!application) return failure(res, 404, 'Application not found.');
  if (application.status !== 'pending') {
    return failure(res, 409, `Application is already ${application.status}.`);
  }

  application.status = 'rejected';
  application.reviewedBy = req.user._id;
  application.reviewNote = req.body.reviewNote || '';
  await application.save();

  return success(res, 200, 'Application rejected.', application);
});

module.exports = {
  submitApplication,
  getMyApplications,
  listApplications,
  approveApplication,
  rejectApplication,
};
