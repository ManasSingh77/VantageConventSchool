import mongoose from 'mongoose';

const auditSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true }, entityType: { type: String, required: true },
  entityId: mongoose.Schema.Types.ObjectId, details: mongoose.Schema.Types.Mixed
}, { timestamps: true });
export default mongoose.model('AuditLog', auditSchema);

