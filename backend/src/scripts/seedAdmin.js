// Usage: node src/scripts/seedAdmin.js <email> [password] [full name]
//   npm run seed:admin -- admin@example.com 'S3curePassw0rd' 'Admin Name'
//
// Creates the user if they don't exist yet, then sets role=admin.
// Without a password the admin signs in with "Continue with Google" using
// that email. This is the only way an Admin account is created - there is
// no public admin registration endpoint, by design.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, sequelize } = require('../config/db');
const { User } = require('../models');

const run = async () => {
  const [email, password, fullName] = process.argv.slice(2);
  if (!email) {
    console.error('Usage: node src/scripts/seedAdmin.js <email> [password] [full name]');
    process.exit(1);
  }
  if (password && (password.length < 8 || password.length > 72)) {
    console.error('Password must be 8 to 72 characters.');
    process.exit(1);
  }

  await connectDB();

  const values = {
    role: 'admin',
    isActive: true,
    // The operator vouches for this address, so Google sign-in can link to it
    // without resetting the password.
    emailVerified: true,
    ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}),
    ...(fullName ? { fullName } : {}),
  };

  let user = await User.findOne({ where: { email: email.trim().toLowerCase() } });
  if (user) await user.update(values);
  else user = await User.create({ email, ...values });

  console.log(`[seed] ${user.email} is now an admin.`, user.id);
  await sequelize.close();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
