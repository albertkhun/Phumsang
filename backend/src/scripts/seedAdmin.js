// Usage: node src/scripts/seedAdmin.js +919999999999
// Creates the user if they don't exist yet, then sets role=admin.
// This is the only way an Admin account is created - there is no public
// admin registration endpoint, by design.
require('dotenv').config();
const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');

const run = async () => {
  const phone = process.argv[2];
  if (!phone) {
    console.error('Usage: node src/scripts/seedAdmin.js <phone>');
    process.exit(1);
  }

  await mongoose.connect(env.mongoUri);

  const user = await User.findOneAndUpdate(
    { phone },
    { phone, role: 'admin', isActive: true },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  console.log(`[seed] ${phone} is now an admin.`, user._id.toString());
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
