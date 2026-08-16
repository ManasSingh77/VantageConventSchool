import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDatabase } from '../src/config/db.js';
import User from '../src/models/User.js';

const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
const nextPassword = process.argv[2] || process.env.RESET_PASSWORD || '123';

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI is missing');
}

if (!nextPassword) {
  throw new Error('New password is missing');
}

await connectDatabase(process.env.MONGODB_URI);

const user = await User.findOne({ username, role: 'admin' });
if (!user) {
  throw new Error(`Admin user not found for username: ${username}`);
}

user.passwordHash = await bcrypt.hash(nextPassword, 12);
await user.save();

const verified = await bcrypt.compare(nextPassword, user.passwordHash);
console.log(`Admin password reset for ${username}`);
console.log(`Password verification: ${verified ? 'ok' : 'failed'}`);
