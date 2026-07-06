import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['admin', 'employee'], required: true },
  active: { type: Boolean, default: true },
  lastLoginAt: Date
}, { timestamps: true });

export default mongoose.model('User', userSchema);

