import mongoose from 'mongoose';

const feeRuleSchema = new mongoose.Schema({
  className: { type: String, required: true }, academicYear: { type: String, required: true },
  academicQuarterlyFee: { type: Number, min: 0, default: 0 },
  transportQuarterlyFee: { type: Number, min: 0, default: 0 },
  academicFees: {
    q1: { type: Number, min: 0, default: 0 }, q2: { type: Number, min: 0, default: 0 },
    q3: { type: Number, min: 0, default: 0 }, q4: { type: Number, min: 0, default: 0 }
  },
  transportFees: {
    q1: { type: Number, min: 0, default: 0 }, q2: { type: Number, min: 0, default: 0 },
    q3: { type: Number, min: 0, default: 0 }, q4: { type: Number, min: 0, default: 0 }
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
feeRuleSchema.index({ className: 1, academicYear: 1 }, { unique: true });

export default mongoose.model('FeeRule', feeRuleSchema);
