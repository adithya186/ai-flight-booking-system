import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'System Admin';

  if (!email || !password) {
    console.error('Usage: set ADMIN_EMAIL and ADMIN_PASSWORD environment variables before running seed:admin.');
    process.exit(1);
  }

  await connectDB(env.MONGODB_URI);
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    {
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'admin',
    },
    { upsert: true, new: true }
  );

  console.log(`[Seed] Admin user ready: ${user.email} (role: ${user.role})`);
  await disconnectDB();
}

seedAdmin().catch(async (err) => {
  console.error('[Seed] Failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
