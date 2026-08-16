import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema({
  feeType: { type: String, enum: ['academic', 'transport'], required: true },
  quarter: { type: Number, min: 0, max: 4, required: true },
  academicYear: { type: String, required: true }, amount: { type: Number, min: 0, required: true }
}, { _id: false });

const paymentSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  receiptNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  amount: { type: Number, required: true, min: 0 }, allocations: { type: [allocationSchema], required: true },
  paymentDate: { type: Date, required: true, default: Date.now },
  paymentMode: { type: String, enum: ['cash', 'upi', 'card', 'bank'], default: 'cash' },
  transactionReference: { type: String, trim: true },
  note: { type: String, trim: true }, receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lastEditedAt: Date
}, { timestamps: true });

export default mongoose.model('Payment', paymentSchema);
