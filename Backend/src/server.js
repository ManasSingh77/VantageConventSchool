import 'dotenv/config';
import bcrypt from 'bcryptjs'; import app from './app.js'; import { connectDatabase } from './config/db.js'; import User from './models/User.js';

const port = process.env.PORT || 4000;
await connectDatabase(process.env.MONGODB_URI);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
const adminUsername = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
if (!(await User.exists({ role: 'admin' }))) {
  if (!process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD is required for initial setup');
  await User.create({ username: adminUsername, name: 'School Administrator', role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) });
  console.log(`Initial admin created: ${adminUsername}`);
}
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
