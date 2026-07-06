import mongoose from 'mongoose';

const concessionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  feeType: { type: String, enum: ['academic', 'transport'], required: true },
  quarter: { type: Number, min: 1, max: 4, required: true },
  academicYear: { type: String, required: true },
  amount: { type: Number, min: 0, required: true },
  note: { type: String, trim: true },
  grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

concessionSchema.index({ student: 1, academicYear: 1, feeType: 1, quarter: 1 });

export default mongoose.model('Concession', concessionSchema);
